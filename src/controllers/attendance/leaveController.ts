import { Request, Response } from "express";
import { Leave } from "../../models/leaveModel";
import mongoose, { Types } from "mongoose";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { ExportFormat, LeaveDurationType, LeaveStatus, LeaveType, SalaryStatus, UserType, LeaveApprovalStatus } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";
import {
  calendarDateKeyInZone,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import {
  applyLeaveListStatusFilters,
  buildLeaveActorStatusMatch,
  buildLeaveListResolvedSiteIdMatchStage,
  LEAVE_ACTOR_CANCELLED_FILTER,
  parseOptionalLeaveStatusQuery,
  resolveLeaveListSiteManagementFilterIds,
  getLeaveSubjectUserIdsAssignedToSites,
} from "../../utils/helper/leaveListFilterHelper";
// Legacy annual leave settings model — replaced by guard leave policy snapshot.
// import { LeaveSetting } from "../../models/leaveSettingModel";
import { User } from "../../models/userModel";
import { updateDailyAttendanceForLeave } from "../../utils/helper/dailyAttendanceHelper";
import { UserDocumentType } from "../../models/documentModel";
import { Document as UserDocument } from "../../models/documentModel";
import { Document as DocumentModel } from "../../models/documentModel";
import { Scheduling } from "../../models/schedulingModel";
import path from "path";
import fs from "fs";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { AvailabilitySetting } from "../../models/availabilitySettingModel";
import moment from "moment-timezone";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { normalizeWeekOffDays } from "../../utils/helper/weekOffDaysHelper";
import {
  sendLeaveCancelNotifications,
  sendLeaveDecisionNotifications,
  sendLeaveNotifications,
} from "../../utils/helper/notificationHelper";
import { checkUserPermission } from "../../middlewares/userPermission";
import { isEmpty } from "lodash";
import { Salary } from "../../models/salaryModel";
import { removeDocuments as removeDocumentsUploadHelper } from "../../utils/helper/uploadHelper";
import { getActiveAssignment, incrementTakenDays } from "../../services/guardLeavePolicyService";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
  applyCompanyAction,
  applyCompanyApprovedLeaveSideEffects,
  applySiteAction,
  buildInitialApprovalState,
  hasActiveSiteSupervisorForLeave,
  isLeaveSiteApprovalRequired,
  isLeaveSitePending,
  resolveSnapshotLeaveFields,
} from "../../services/leaveApprovalService";
import { cancelLeaveByActor } from "../../services/leaveCancelService";
import { editGuardLeave, editLeaveByActor, assertSiteLeaveDatesWithinSchedule } from "../../services/leaveEditService";
import { LeaveEditHistory } from "../../models/leaveEditHistoryModel";
import { attachSalaryReleasedFlagsToLeaves } from "../../services/leaveSalaryGuardService";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import {
  buildLeaveActionLockKey,
  buildLeaveGuardMutationLockKey,
} from "../../utils/helper/leaveRedisLockHelper";
import { getEarliestLeaveDate } from "../../services/leavePolicyRulesService";
import {
  buildLeaveExportRow,
  localizeExportDigits,
} from "../../utils/helper/leaveExportHelper";
import {
  getExportT,
  isRtlLanguage,
  resolveExportLanguage,
  exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";

/** weekOffDays + joinDate from Guard or SiteSupervisor profile for the leave subject. */
const resolveLeaveSubjectProfile = async (
  subjectUserId: string | Types.ObjectId,
  subjectUserType?: number
): Promise<{ weekOffDays?: number[]; joinDate?: Date } | null> => {
  const userOid = new mongoose.Types.ObjectId(String(subjectUserId));
  if (subjectUserType === UserType.SITE_SUPERVISOR) {
    return SiteSupervisor.findOne({ user: userOid }, { weekOffDays: 1, joinDate: 1 }).lean();
  }
  if (subjectUserType === UserType.GUARD) {
    return Guard.findOne({ user: userOid }, { weekOffDays: 1, joinDate: 1 }).lean();
  }
  const guardDoc = await Guard.findOne({ user: userOid }, { weekOffDays: 1, joinDate: 1 }).lean();
  if (guardDoc) return guardDoc;
  return SiteSupervisor.findOne({ user: userOid }, { weekOffDays: 1, joinDate: 1 }).lean();
};

const resolveLeaveSubjectIdFromBody = (
  userType: number,
  loginUserID: Types.ObjectId | string,
  body: { assigneeId?: string }
) => {
  const subjectFromBody = body.assigneeId;
  if (userType === UserType.SITE_SUPERVISOR && isEmpty(subjectFromBody)) {
    return loginUserID;
  }
  if ([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType)) {
    return subjectFromBody;
  }
  return loginUserID;
};

const  applyLeave = async (req: Request, res: Response) => {
  let leaveGuardLock: Awaited<ReturnType<typeof acquireLock>> = null;
  try {
    const {
      _id,
      assigneeId,
      companyLeaveTypeId,
      leaveDate = [],
      reason,
      attachments = [],
      removeAttachments = [],
    } = req.body;

    const { userType, _id: loginUserID } = req.user as UserPayload;

    await checkUserPermission(loginUserID.toString(), userType, {
      [UserType.COMPANY_ROLE]: _id ? ["leave_list", "leave_update"] : ["leave_list", "leave_add"],
    });

    let userId = resolveLeaveSubjectIdFromBody(userType, loginUserID, { assigneeId });

    if (_id && mongoose.Types.ObjectId.isValid(_id)) {
      const leaveForGuard = await Leave.findOne({
        _id: new mongoose.Types.ObjectId(_id),
        isDeleted: 0,
        isCancelled: { $ne: true },
      }).select("userId");

      if (leaveForGuard) {
        userId = leaveForGuard.userId;
      }
    }

    // SS applying/editing own leave (subject) vs on-behalf of a guard (actor).
    const isSsSelfLeave =
      userType === UserType.SITE_SUPERVISOR && String(userId) === String(loginUserID);

    leaveGuardLock = await acquireLock(buildLeaveGuardMutationLockKey(String(userId)));
    if (!leaveGuardLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    const companyId: any = await getCompanyId(req);
    const findGuard = await User.findOne({ _id: userId, isDeleted: 0 });

    const isActingOnBehalf =
      [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) ||
      (userType === UserType.SITE_SUPERVISOR && !isSsSelfLeave);

    if (isActingOnBehalf && isEmpty(_id) && (!userId || !findGuard)) {
      return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
    }

    if (
      userType === UserType.SITE_SUPERVISOR &&
      isSsSelfLeave &&
      isEmpty(_id) &&
      !findGuard
    ) {
      return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
    }

    let initialStatus = LeaveStatus.PENDING;
    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) && isEmpty(_id)) {
      initialStatus = LeaveStatus.APPROVED;
    }

    // Approval state for new leaves is rebuilt after leave dates are normalized (SS check needs dates).
    let approvalState = buildInitialApprovalState(userType, isEmpty(_id), loginUserID, {
      isSelfLeave: isSsSelfLeave,
      subjectUserType: findGuard?.userType,
    });

    if (
      isActingOnBehalf &&
      String(findGuard?.companyId) !== String(companyId)
    ) {
      return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
    }

    if (
      isSsSelfLeave &&
      findGuard &&
      String(findGuard.companyId) !== String(companyId)
    ) {
      return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
    }

    if (!Array.isArray(leaveDate) || leaveDate.length === 0) {
      return prepareErrorResponse(
        req,
        res,
        req.t("leave.Invalid_leave_date"),
        StatusCodes.BAD_REQUEST
      );
    }

    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);

    const utcLeaveDate = leaveDate.map((entry) => ({
      date: normalizeJoinDateToStoredInstant(entry.date, companyAttendanceTz),
      durationType: entry.durationType,
    }));

    const holidays = await HolidaySetting.find({
      user: new mongoose.Types.ObjectId(companyId),
      isDeleted: 0,
    }).select("date");

    const holidayDatesSet = new Set(
      holidays.map((holiday) => calendarDateKeyInZone(holiday.date, attendanceZone))
    );

    const subjectProfile = await resolveLeaveSubjectProfile(userId, findGuard?.userType);
    const weekOffDaySet = new Set(normalizeWeekOffDays(subjectProfile?.weekOffDays));

    // New block: skip holidays and week-offs instead of throwing error
    const dateSet = new Set();
    const finalValidDates: typeof utcLeaveDate = [];

    for (const entry of utcLeaveDate) {
      const entryDateStr = calendarDateKeyInZone(entry.date, attendanceZone);

      if (dateSet.has(entryDateStr)) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Duplicate_leave_date", { date: entryDateStr }),
          StatusCodes.BAD_REQUEST
        );
      }

      if (holidayDatesSet.has(entryDateStr)) {
        continue;
      }

      if (weekOffDaySet.size > 0 && weekOffDaySet.has(moment.tz(entry.date, attendanceZone).day())) {
        continue;
      }

      dateSet.add(entryDateStr);
      finalValidDates.push(entry);
    }

    if (finalValidDates.length === 0) {
      return prepareErrorResponse(
        req,
        res,
        req.t("leave.No_valid_leave_days"),
        StatusCodes.BAD_REQUEST
      );
    }

    // On-behalf only: SS must have the guard scheduled on an assigned site.
    if (userType === UserType.SITE_SUPERVISOR && !isSsSelfLeave && isEmpty(_id) && findGuard) {
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(loginUserID, companyId);
      await assertSiteLeaveDatesWithinSchedule(
        assignedSiteIds,
        userId,
        finalValidDates,
        attendanceZone
      );
    }

    // Leave date window by actor type (company timezone based):
    // Subject (Guard / SS self): currentDate - 5 days to currentDate + 3 months
    // Company / SS on-behalf:    currentDate - 1 month to currentDate + 3 months
    const nowInCompanyTz = moment.tz(attendanceZone).startOf("day");
    const usesAdminDateWindow =
      [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) ||
      (userType === UserType.SITE_SUPERVISOR && !isSsSelfLeave);
    const minAllowedDate = usesAdminDateWindow
      ? nowInCompanyTz.clone().subtract(1, "month").startOf("day")
      : nowInCompanyTz.clone().subtract(5, "days").startOf("day");
    const maxAllowedDate = nowInCompanyTz.clone().add(3, "months").endOf("day");

    const outOfAllowedRange = finalValidDates.some((entry) => {
      const leaveDay = moment.tz(entry.date, attendanceZone).startOf("day");
      return leaveDay.isBefore(minAllowedDate) || leaveDay.isAfter(maxAllowedDate);
    });

    const isAdminLeaveEdit =
      _id &&
      mongoose.Types.ObjectId.isValid(_id) &&
      ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) ||
        (userType === UserType.SITE_SUPERVISOR && !isSsSelfLeave));

    if (!isAdminLeaveEdit && outOfAllowedRange) {
      return prepareErrorResponse(
        req,
        res,
        req.t("leave.Leave_date_out_of_allowed_range"),
        StatusCodes.BAD_REQUEST
      );
    }

    // If salary for leave month is already released, leave apply/update is not allowed.
    const leaveMonthYearPairMap = new Map<string, { year: number; month: number }>();
    for (const entry of finalValidDates) {
      const day = moment.tz(entry.date, attendanceZone);
      if (!day.isValid()) continue;
      const year = day.year();
      const month = day.month() + 1;
      if (!Number.isFinite(year) || !Number.isFinite(month)) continue;
      leaveMonthYearPairMap.set(`${year}-${month}`, { year, month });
    }
    const leaveMonthYearPairs = [...leaveMonthYearPairMap.values()];

    const releasedSalaries =
      leaveMonthYearPairs.length > 0
        ? await Salary.find({
            assigneeId: new mongoose.Types.ObjectId(String(userId)),
            company: new mongoose.Types.ObjectId(String(companyId)),
            isDeleted: 0,
            isSalaryGiven: true,
            status: SalaryStatus.RELEASED,
            $or: leaveMonthYearPairs,
          }).select("month year")
        : [];

    if (releasedSalaries.length > 0) {
      return prepareErrorResponse(
        req,
        res,
        req.t("leave.Cannot_apply_leave_salary_already_released"),
        StatusCodes.BAD_REQUEST
      );
    }

    // Leave date must be on/after subject joining date (Guard or Site Supervisor).
    if (subjectProfile?.joinDate) {
      const joinDayKey = calendarDateKeyInZone(subjectProfile.joinDate, attendanceZone);
      const datesBeforeJoin = finalValidDates
        .map((entry) => calendarDateKeyInZone(entry.date, attendanceZone))
        .filter((dateKey) => dateKey < joinDayKey);

      if (datesBeforeJoin.length > 0) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Cannot_apply_leave_before_join_date", {
            joinDate: joinDayKey,
            dates: [...new Set(datesBeforeJoin)].join(", "),
          }),
          StatusCodes.BAD_REQUEST
        );
      }
    }

    // Calculate totalDays
    let totalDays = 0;
    for (const entry of finalValidDates) {
      switch (entry.durationType) {
        case LeaveDurationType.FIRST_HALF:
        case LeaveDurationType.SECOND_HALF:
          totalDays += 0.5;
          break;
        case LeaveDurationType.FULL_DAY:
          totalDays += 1;
          break;
      }
    }

    if (!_id) {
      const leaveDates = finalValidDates.map((ld) => ld.date);
      const existingLeave = await Leave.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        isDeleted: 0,
        isCancelled: { $ne: true },
        "leaveDate.date": {
          $in: leaveDates,
        },
        $or: [
          { companyStatus: { $in: [LeaveApprovalStatus.PENDING, LeaveApprovalStatus.APPROVED] } },
          {
            companyStatus: { $exists: false },
            status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
          },
        ],
      });

      if (existingLeave) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Leave_already_applied_for_date_range"),
          StatusCodes.CONFLICT
        );
      }
    }

    const activeAssignment = await getActiveAssignment(String(userId));

    if (!activeAssignment) {
      return prepareErrorResponse(
        req,
        res,
        req.t("guard.leave_assignment_not_found"),
        StatusCodes.BAD_REQUEST
      );
    }

    if (!companyLeaveTypeId) {
      return prepareErrorResponse(
        req,
        res,
        req.t("validation.companyLeaveTypeId_required"),
        StatusCodes.BAD_REQUEST
      );
    }

    if (_id) {
      const existingLeave = await Leave.findOne({
        _id: new mongoose.Types.ObjectId(_id),
        isDeleted: 0,
        isCancelled: { $ne: true },
      });

      if (!existingLeave) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Leave_not_found"),
          StatusCodes.NOT_FOUND
        );
      }

      const targetGuardId = existingLeave.userId;
      const existingDocCount = await DocumentModel.countDocuments({
        userId: targetGuardId,
        leaveId: existingLeave._id,
        type: UserDocumentType.LEAVE_DOC,
        isDeleted: 0,
      });
      const removedCount = Array.isArray(removeAttachments) ? removeAttachments.length : 0;
      const newAttachmentCount = Array.isArray(attachments) ? attachments.length : 0;
      const effectiveAttachmentCount = Math.max(0, existingDocCount - removedCount) + newAttachmentCount;
      const hasAttachmentChanges = newAttachmentCount > 0 || removedCount > 0;

      const editPayload = {
        companyLeaveTypeId,
        leaveDate: finalValidDates.map((entry) => ({
          date: entry.date,
          durationType: entry.durationType,
        })),
        reason,
      };

      const editOptions = {
        attachmentCount: effectiveAttachmentCount,
        attendanceZone,
        hasAttachmentChanges,
        companyId,
      };

      let editResult: { leave: { _id: mongoose.Types.ObjectId }; isReplacement: boolean };

      if (
        userType === UserType.GUARD ||
        (userType === UserType.SITE_SUPERVISOR && String(loginUserID) === String(targetGuardId))
      ) {
        if (String(loginUserID) !== String(targetGuardId)) {
          return prepareErrorResponse(
            req,
            res,
            req.t("leave.Leave_not_found"),
            StatusCodes.NOT_FOUND
          );
        }

        editResult = await editGuardLeave(_id, targetGuardId, editPayload, undefined, editOptions);
      } else if (
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) ||
        (userType === UserType.SITE_SUPERVISOR && String(loginUserID) !== String(targetGuardId))
      ) {
        if (
          [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) &&
          String(findGuard?.companyId) !== String(companyId)
        ) {
          return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
        }

        editResult = await editLeaveByActor(
          _id,
          { _id: loginUserID, userType },
          editPayload,
          editOptions
        );
      } else {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Cannot_edit_leave"),
          StatusCodes.FORBIDDEN
        );
      }

      if (attachments.length > 0) {
        await createDocuments(attachments, targetGuardId, editResult.leave._id);
      }

      if (removeAttachments && Array.isArray(removeAttachments) && removeAttachments.length > 0) {
        await removeDocuments(removeAttachments, String(targetGuardId));
      }

      const message = req.t("leave.Leave_updated");

      return prepareSuccessResponse(StatusCodes.OK, req, res, message, {
        leaveId: editResult.leave._id,
      });
    }

    const isSubjectApplicant =
      userType === UserType.GUARD ||
      (userType === UserType.SITE_SUPERVISOR && isSsSelfLeave);

    // Guard self-apply (site-required): escalate immediately when no active SS for covering sites.
    let escalateToCompany = false;
    const subjectNeedsSiteApproval =
      isLeaveSiteApprovalRequired(findGuard?.userType) &&
      userType === UserType.GUARD &&
      !isSsSelfLeave;
    if (subjectNeedsSiteApproval) {
      const ssCheck = await hasActiveSiteSupervisorForLeave(
        userId,
        companyId,
        finalValidDates
      );
      escalateToCompany = !ssCheck.hasSupervisor;
      approvalState = buildInitialApprovalState(userType, true, loginUserID, {
        isSelfLeave: isSsSelfLeave,
        subjectUserType: findGuard?.userType,
        escalateToCompany,
      });
    }

    const snapshotLeaveFields = await resolveSnapshotLeaveFields(
      userId,
      companyLeaveTypeId,
      totalDays,
      {
        totalDays,
        earliestLeaveDate: getEarliestLeaveDate(finalValidDates, attendanceZone),
        attendanceZone,
        joinDate: subjectProfile?.joinDate,
        attachmentCount: attachments.length,
        // Company and site-on-behalf skip medical document and advance notice.
        // Eligible-after-join (for example 200 days) still applies to guard and supervisor.
        enforceMedicalDocument: isSubjectApplicant,
        enforceApplicantTimingRules: isSubjectApplicant,
      }
    );
    const resolvedLeaveType = snapshotLeaveFields.leaveType;

    const leaveFields: any = {
        userId: new mongoose.Types.ObjectId(userId),
        leaveType: resolvedLeaveType,
        leaveDate: finalValidDates,
        totalDays,
        reason,
        status: approvalState.status,
        siteStatus: approvalState.siteStatus,
        companyStatus: approvalState.companyStatus,
        appliedBy: loginUserID,
        appliedByType: userType,
        ...(snapshotLeaveFields ?? {}),
      };

      if ((approvalState as any).escalatedAt) {
        leaveFields.escalatedAt = (approvalState as any).escalatedAt;
      }
      if (approvalState.siteActionBy) {
        leaveFields.siteActionBy = approvalState.siteActionBy;
        leaveFields.siteActionAt = approvalState.siteActionAt;
      }
      if (approvalState.companyActionBy) {
        leaveFields.companyActionBy = approvalState.companyActionBy;
        leaveFields.companyActionAt = approvalState.companyActionAt;
      }
      if (approvalState.status === LeaveStatus.APPROVED) {
        leaveFields.approvedBy = loginUserID;
        leaveFields.approvedAt = moment().utc().toDate();
        leaveFields.rejectionReason = null;
      }

    const leave = new Leave(leaveFields);
    await leave.save();

    if (leave.leaveCode) {
      await incrementTakenDays(userId, leave.leaveCode, leave.totalDays);
    }

    if (attachments.length > 0) {
      await createDocuments(
        attachments,
        new mongoose.Types.ObjectId(String(userId)),
        leave._id
      );
    }

    // Update attendance and balances when company auto-approves on apply
    if (approvalState.companyStatus === LeaveApprovalStatus.APPROVED) {
      await applyCompanyApprovedLeaveSideEffects(leave, userId);
    }

    const message =
      resolvedLeaveType === LeaveType.UNPAID
        ? req.t("leave.Unpaid_leave_applied", { totalDays })
        : req.t("leave.Leave_applied");

    const findNewGuard = await User.findOne({ _id: userId, isDeleted: 0 });
    if (
      [UserType.GUARD, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(
        userType
      )
    ) {
      sendLeaveNotifications({
        guard: findNewGuard,
        companyId,
        leave,
        createdByType: userType,
        senderId: loginUserID.toString(),
        escalatedToCompany: leave.siteStatus === LeaveApprovalStatus.ESCALATED,
      });
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    console.error("applyLeave error:", error);
    const messageKey = error?.message || "error.internal_server_error";
    const localizedMessage = error?.data ? req.t(messageKey, error.data) : req.t(messageKey);
    return res
      .status(error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR)
      .send({ error: localizedMessage });
  } finally {
    await releaseLock(leaveGuardLock);
  }
};

// Get leave list
const getLeaveList = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const { status, startDate, endDate, leaveType, siteStatus, companyStatus } = req.query;
    const isAll = req.query.isAll === "true";
    const user = req.user as UserPayload;
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
    const assigneeUserTypeRaw = req.query.assigneeUserType
      ? parseInt(String(req.query.assigneeUserType), 10)
      : NaN;
    const assigneeUserTypeFilter =
      assigneeUserTypeRaw === UserType.GUARD || assigneeUserTypeRaw === UserType.SITE_SUPERVISOR
        ? assigneeUserTypeRaw
        : undefined;

    // Build match filter
    const matchFilter: any = { isDeleted: 0 };

    const siteFilterIds = await resolveLeaveListSiteManagementFilterIds(
      req.query.siteId as string,
      companyId,
      user.userType
    );

    if (user.userType === UserType.GUARD || user.userType === UserType.SITE_SUPERVISOR) {
      // SS leave-list without site management filters → own leaves (subject).
      // Guard management for assigned sites uses get-site-leave-list.
      matchFilter.userId = new mongoose.Types.ObjectId(user._id);
    } else if (user.userType === UserType.COMPANY) {
      const companyUsers = await User.find({
        companyId: user._id,
        ...(assigneeUserTypeFilter != null ? { userType: assigneeUserTypeFilter } : {}),
      }).select("_id");
      const companyUserIds = companyUsers.map((u) => u._id);
      matchFilter.userId = { $in: companyUserIds };
    } else if (user.userType === UserType.COMPANY_ROLE) {
      const supervisor = await User.findById(user._id).select("companyId");
      const companyUsers = await User.find({
        companyId: supervisor.companyId,
        ...(assigneeUserTypeFilter != null ? { userType: assigneeUserTypeFilter } : {}),
      }).select("_id");
      const companyUserIds = companyUsers.map((u) => u._id);
      matchFilter.userId = { $in: companyUserIds };
    }

    const siteStatusFilter = parseOptionalLeaveStatusQuery(siteStatus);
    applyLeaveListStatusFilters(matchFilter, {
      status: parseOptionalLeaveStatusQuery(status),
      // Applied after Site Supervisor site-status override below.
      siteStatus: undefined,
      companyStatus: parseOptionalLeaveStatusQuery(companyStatus),
    });

    // Leave Type filtering (New!)
    if (leaveType) {
      matchFilter.leaveType = Number(leaveType);
    }

    // Date range filter
    if (startDate || endDate) {
      const queryStartDate = startDate
        ? moment
          .tz(startDate as string, "YYYY-MM-DD", true, attendanceZone)
          .startOf("day")
          .toDate()
        : undefined;
      const queryEndDate = endDate
        ? moment
          .tz(endDate as string, "YYYY-MM-DD", true, attendanceZone)
          .endOf("day")
          .toDate()
        : undefined;

      if (queryStartDate && queryEndDate) {
        matchFilter["leaveDate.date"] = { $gte: queryStartDate, $lte: queryEndDate };
      } else if (queryStartDate) {
        matchFilter["leaveDate.date"] = { $gte: queryStartDate };
      } else if (queryEndDate) {
        matchFilter["leaveDate.date"] = { $lte: queryEndDate };
      }
    }
    // Set deletionCutoffDate based on endDate or current month
    const deletionCutoffDate = startDate
      ? moment
        .tz(startDate as string, "YYYY-MM-DD", true, attendanceZone)
        .startOf("day")
        .toDate()
      : moment.tz(attendanceZone).startOf("month").toDate();

    // Aggregation pipeline
    const aggregationPipeline: any[] = [
      { $match: matchFilter },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "userId",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                companyId: 1,
                profileImage: 1,
                userType: 1,
                isDeleted: 1,
                deletedAt: 1,
                isActive: 1,
              },
            },
          ],
        },
      },
      { $unwind: { path: "$userId", preserveNullAndEmptyArrays: true } },
    ];
    if (assigneeUserTypeFilter != null) {
      aggregationPipeline.push({
        $match: { "userId.userType": assigneeUserTypeFilter },
      });
    }
    // Site Supervisor leave skips site approval (company-only).
    aggregationPipeline.push({
      $addFields: {
        siteStatus: {
          $cond: [
            {
              $and: [
                { $eq: ["$userId.userType", UserType.SITE_SUPERVISOR] },
                {
                  $eq: [
                    { $ifNull: ["$siteStatus", LeaveApprovalStatus.PENDING] },
                    LeaveApprovalStatus.PENDING,
                  ],
                },
              ],
            },
            LeaveApprovalStatus.APPROVED,
            "$siteStatus",
          ],
        },
      },
    });

    const isCompanyLeaveViewer =
      user.userType === UserType.COMPANY || user.userType === UserType.COMPANY_ROLE;
    // Company sees site-approved / rejected / escalated leaves, plus cancelled rows
    // (cancelLeave sets siteStatus/companyStatus to REJECTED, so they would
    // otherwise disappear from the company list and Cancelled filter).
    if (isCompanyLeaveViewer) {
      if (siteStatusFilter != null) {
        if (
          siteStatusFilter === LeaveApprovalStatus.APPROVED ||
          siteStatusFilter === LeaveApprovalStatus.REJECTED ||
          siteStatusFilter === LeaveApprovalStatus.ESCALATED ||
          siteStatusFilter === LEAVE_ACTOR_CANCELLED_FILTER
        ) {
          aggregationPipeline.push({
            $match: buildLeaveActorStatusMatch("siteStatus", siteStatusFilter),
          });
        } else {
          aggregationPipeline.push({ $match: { siteStatus: -1 } });
        }
      } else {
        aggregationPipeline.push({
          $match: {
            $or: [
              {
                isCancelled: { $ne: true },
                siteStatus: {
                  $in: [
                    LeaveApprovalStatus.APPROVED,
                    LeaveApprovalStatus.REJECTED,
                    LeaveApprovalStatus.ESCALATED,
                  ],
                },
              },
              { isCancelled: true },
            ],
          },
        });
      }
    } else if (siteStatusFilter != null) {
      aggregationPipeline.push({
        $match: buildLeaveActorStatusMatch("siteStatus", siteStatusFilter),
      });
    }
    if (!isAll) {
      aggregationPipeline.push({
        $match: {
          $or: [{ "userId.deletedAt": null }, { "userId.deletedAt": { $gt: deletionCutoffDate } }],
        },
      });
    }
    aggregationPipeline.push(
      {
        $lookup: {
          from: "documents",
          localField: "_id",
          foreignField: "leave",
          as: "documents",
          pipeline: [
            { $match: { isDeleted: 0 } },
            {
              $project: {
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "approvedBy",
          foreignField: "_id",
          as: "approvedBy",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
              },
            },
          ],
        },
      },
      { $unwind: { path: "$approvedBy", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "appliedBy",
          foreignField: "_id",
          as: "appliedByUser",
          pipeline: [{ $project: { name: 1, email: 1 } }],
        },
      },
      { $unwind: { path: "$appliedByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteActionBy",
          foreignField: "_id",
          as: "siteActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$siteActionByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "companyActionBy",
          foreignField: "_id",
          as: "companyActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$companyActionByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "cancelledBy",
          foreignField: "_id",
          as: "cancelledByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$cancelledByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "companyleavetypes",
          localField: "companyLeaveTypeId",
          foreignField: "_id",
          as: "companyLeaveTypeDoc",
          pipeline: [{ $project: { leaveName: 1 } }],
        },
      },
      { $unwind: { path: "$companyLeaveTypeDoc", preserveNullAndEmptyArrays: true } },
      // Lookup guard profile to get default siteId
      {
        $lookup: {
          from: "guards",
          localField: "userId._id",
          foreignField: "user",
          as: "guardProfile",
          pipeline: [{ $project: { siteId: 1, siteManagementId: 1 } }],
        },
      },
      { $unwind: { path: "$guardProfile", preserveNullAndEmptyArrays: true } },
      // Site Supervisor profile (for company site filter + display fallback)
      {
        $lookup: {
          from: SiteSupervisor.collection.name,
          localField: "userId._id",
          foreignField: "user",
          as: "siteSupervisorProfile",
          pipeline: [{ $project: { siteManagementIds: 1 } }],
        },
      },
      { $unwind: { path: "$siteSupervisorProfile", preserveNullAndEmptyArrays: true } },
      // Lookup most-recent active scheduling for this subject to get current site
      {
        $lookup: {
          from: "schedulings",
          let: { guardUserId: "$userId._id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$assigneeId", "$$guardUserId"] },
                isDeleted: 0,
                isCancel: 1,
              },
            },
            { $sort: { toDate: -1 } },
            { $limit: 1 },
            {
              $lookup: {
                from: "users",
                localField: "siteManagementId",
                foreignField: "_id",
                as: "siteDoc",
                pipeline: [{ $project: { name: 1 } }],
              },
            },
            { $unwind: { path: "$siteDoc", preserveNullAndEmptyArrays: true } },
            { $project: { siteManagementId: 1, siteName: "$siteDoc.name" } },
          ],
          as: "latestSchedule",
        },
      },
      { $unwind: { path: "$latestSchedule", preserveNullAndEmptyArrays: true } },
      // Lookup fallback site name from guard's default siteId
      {
        $lookup: {
          from: "users",
          localField: "guardProfile.siteManagementId",
          foreignField: "_id",
          as: "defaultSiteDoc",
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      { $unwind: { path: "$defaultSiteDoc", preserveNullAndEmptyArrays: true } }
    );

    if (siteFilterIds.length > 0) {
      aggregationPipeline.push(buildLeaveListResolvedSiteIdMatchStage(siteFilterIds));
    }

    // If search is present, filter by user name/email inside aggregation
    if (search) {
      aggregationPipeline.push({
        $match: {
          $or: [
            { "userId.name": { $regex: search, $options: "i" } },
            { "userId.email": { $regex: search, $options: "i" } },
          ],
        },
      });
    }

    // Use $facet to get both total count and paginated data
    aggregationPipeline.push({
      $facet: {
        data: [
          { $sort: { createdAt: -1, _id: -1 } },
          ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          {
            $project: {
              _id: 1,
              leaveType: 1,
              createdAt: 1,
              leaveDate: {
                $map: {
                  input: "$leaveDate",
                  as: "dateObj",
                  in: {
                    _id: "$$dateObj._id",
                    date: "$$dateObj.date",
                    durationType: "$$dateObj.durationType",
                  },
                },
              },
              totalDays: 1,
              reason: 1,
              status: 1,
              leaveCode: 1,
              leaveName: "$companyLeaveTypeDoc.leaveName",
              companyLeaveTypeId: 1,
              siteStatus: 1,
              escalatedAt: 1,
              companyStatus: 1,
              siteActionAt: 1,
              companyActionAt: 1,
              siteRejectionReason: 1,
              companyRejectionReason: 1,
              isCancelled: 1,
              isPolicyChanged: 1,
              policyChangedAt: 1,
              previousLeavePolicyAssignmentId: 1,
              cancelledAt: 1,
              cancelledByType: 1,
              appliedByType: 1,
              cancelledBy: {
                $cond: {
                  if: { $ifNull: ["$cancelledByUser._id", false] },
                  then: {
                    _id: "$cancelledByUser._id",
                    name: "$cancelledByUser.name",
                    userType: "$cancelledByUser.userType",
                  },
                  else: null,
                },
              },
              siteActionBy: {
                $cond: {
                  if: { $ifNull: ["$siteActionByUser._id", false] },
                  then: {
                    _id: "$siteActionByUser._id",
                    name: "$siteActionByUser.name",
                    userType: "$siteActionByUser.userType",
                  },
                  else: null,
                },
              },
              companyActionBy: {
                $cond: {
                  if: { $ifNull: ["$companyActionByUser._id", false] },
                  then: {
                    _id: "$companyActionByUser._id",
                    name: "$companyActionByUser.name",
                    userType: "$companyActionByUser.userType",
                  },
                  else: null,
                },
              },
              appliedBy: {
                $cond: {
                  if: { $ifNull: ["$appliedByUser._id", false] },
                  then: {
                    _id: "$appliedByUser._id",
                    name: "$appliedByUser.name",
                    email: "$appliedByUser.email",
                  },
                  else: {},
                },
              },
              userId: {
                _id: "$userId._id",
                name: "$userId.name",
                email: "$userId.email",
                companyId: "$userId.companyId",
                profileImage: "$userId.profileImage",
                isActive: "$userId.isActive",
                isDeleted: "$userId.isDeleted",
              },
              approvedBy: {
                $cond: {
                  if: { $ifNull: ["$approvedBy._id", false] },
                  then: {
                    _id: "$approvedBy._id",
                    name: "$approvedBy.name",
                    email: "$approvedBy.email",
                  },
                  else: {},
                },
              },
              approvedAt: 1,
              rejectionReason: 1,
              siteName: {
                $ifNull: ["$latestSchedule.siteName", { $ifNull: ["$defaultSiteDoc.name", null] }],
              },
              siteId: {
                $ifNull: [
                  "$latestSchedule.siteManagementId",
                  { $ifNull: ["$guardProfile.siteManagementId", null] },
                ],
              },
              documents: {
                $map: {
                  input: "$documents",
                  as: "doc",
                  in: {
                    _id: "$$doc._id",
                    name: "$$doc.name",
                    fileUrl: "$$doc.fileUrl",
                    fileType: "$$doc.fileType",
                    fileSize: "$$doc.fileSize",
                    thumbnail: "$$doc.thumbnail",
                  },
                },
              },
            },
          },
        ],
        totalCount: [{ $count: "count" }],
      },
    });

    // Execute aggregation
    const result = await Leave.aggregate(aggregationPipeline);
    const leaves = result[0]?.data || [];
    const leavesWithSalaryFlag = await attachSalaryReleasedFlagsToLeaves(
      leaves,
      companyId,
      attendanceZone
    );
    const total = result[0]?.totalCount?.[0]?.count || 0;
    const meta = {
      total,
      page: page || 1,
      limit: limit || total,
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, leavesWithSalaryFlag, meta);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const handleLeaveApproval = async (req: Request, res: Response) => {
  const { leaveId } = req.body;
  const leaveLock = await acquireLock(buildLeaveActionLockKey(String(leaveId)));
  if (!leaveLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const { status, rejectionReason } = req.body;
    const approver = req.user as UserPayload;

    if (status === LeaveStatus.PENDING) {
      return throwError("leave.Invalid_status_value", StatusCodes.BAD_REQUEST);
    }

    const action =
      status === LeaveStatus.APPROVED
        ? LeaveApprovalStatus.APPROVED
        : LeaveApprovalStatus.REJECTED;

    const leaveRecord = await Leave.findOne({
      _id: new mongoose.Types.ObjectId(leaveId),
      isDeleted: 0,
    }).populate("userId");

    if (!leaveRecord) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    const guard: any = leaveRecord.userId;
    if (!guard || guard.isDeleted === 1 || guard.isActive !== 1) {
      return throwError("attendance.Employee_inactive_or_deleted", StatusCodes.BAD_REQUEST);
    }

    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(approver.userType)) {
      const companyId: any = await getCompanyId(req);
      if (String(guard?.companyId) !== String(companyId)) {
        return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
      }

      const { leave, alreadyProcessed } = await applyCompanyAction(
        leaveId,
        action,
        approver,
        rejectionReason
      );

      if (alreadyProcessed) {
        const msg =
          action === LeaveApprovalStatus.APPROVED
            ? "leave.Leave_already_approved"
            : "leave.Leave_already_rejected";
        return prepareErrorResponse(req, res, msg, StatusCodes.CONFLICT);
      }

      const msg =
        action === LeaveApprovalStatus.APPROVED ? "leave.Leave_approved" : "leave.Leave_rejected";
      return prepareSuccessResponse(StatusCodes.OK, req, res, msg, { leaveId: leave._id });
    }

    if (approver.userType === UserType.SITE_SUPERVISOR) {
      if (String(guard?._id ?? guard) === String(approver._id)) {
        return prepareErrorResponse(
          req,
          res,
          "leave.Cannot_approve_own_leave",
          StatusCodes.FORBIDDEN
        );
      }

      if (!isLeaveSiteApprovalRequired(guard?.userType)) {
        return prepareErrorResponse(
          req,
          res,
          "leave.Site_approval_not_required",
          StatusCodes.FORBIDDEN
        );
      }

      if (!isLeaveSitePending(leaveRecord)) {
        return prepareErrorResponse(
          req,
          res,
          "leave.Site_approval_already_acted",
          StatusCodes.CONFLICT
        );
      }

      const leave = await applySiteAction(leaveId, action, approver._id, rejectionReason);
      const msg =
        action === LeaveApprovalStatus.APPROVED
          ? "leave.Leave_site_approved"
          : "leave.Leave_site_rejected";
      return prepareSuccessResponse(StatusCodes.OK, req, res, msg, {
        leaveId: leave._id,
        siteStatus: leave.siteStatus,
        companyStatus: leave.companyStatus,
      });
    }

    return throwError("leave.Invalid_status_value", StatusCodes.BAD_REQUEST);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(leaveLock);
  }
};

// Bulk leave approve/reject
export const bulkLeaveApproval = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { leaves } = req.body;
    const approver = req.user as UserPayload;

    const results = [];

    for (const leaveItem of leaves) {
      const { leaveId, status, rejectionReason } = leaveItem;

      const leaveRecord = await Leave.findOne({
        _id: new mongoose.Types.ObjectId(leaveId),
        isDeleted: 0,
      }).populate("userId", "companyId name userType isActive isDeleted");

      if (!leaveRecord) {
        results.push({ leaveId, message: req.t("leave.Leave_not_found") });
        continue;
      }

      const guard: any = leaveRecord.userId;
      if (String(guard?.companyId) !== String(companyId)) {
        results.push({ leaveId, message: req.t("leave.Leave_not_found") });
        continue;
      }

      if (!guard || guard.isDeleted === 1 || guard.isActive !== 1) {
        results.push({ leaveId, message: req.t("attendance.Employee_inactive_or_deleted") });
        continue;
      }

      try {
        const leaveLock = await acquireLock(buildLeaveActionLockKey(String(leaveId)));
        if (!leaveLock) {
          results.push({ leaveId, message: req.t("error.request_in_progress") });
          continue;
        }

        try {
        const action =
          status === LeaveStatus.APPROVED
            ? LeaveApprovalStatus.APPROVED
            : LeaveApprovalStatus.REJECTED;

        if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(approver.userType)) {
          const { alreadyProcessed } = await applyCompanyAction(
            leaveId,
            action,
            approver,
            rejectionReason
          );
          if (alreadyProcessed) {
            results.push({
              leaveId,
              message: req.t(
                action === LeaveApprovalStatus.APPROVED
                  ? "leave.Leave_already_approved"
                  : "leave.Leave_already_rejected"
              ),
            });
            continue;
          }
          results.push({
            leaveId,
            message: req.t(
              action === LeaveApprovalStatus.APPROVED
                ? "leave.Approve_successful"
                : "leave.Reject_successful"
            ),
          });
        } else if (approver.userType === UserType.SITE_SUPERVISOR) {
          if (String(guard?._id ?? guard) === String(approver._id)) {
            results.push({ leaveId, message: req.t("leave.Cannot_approve_own_leave") });
            continue;
          }
          if (!isLeaveSiteApprovalRequired(guard?.userType)) {
            results.push({ leaveId, message: req.t("leave.Site_approval_not_required") });
            continue;
          }
          await applySiteAction(leaveId, action, approver._id, rejectionReason);
          results.push({
            leaveId,
            message: req.t(
              action === LeaveApprovalStatus.APPROVED
                ? "leave.Leave_site_approved"
                : "leave.Leave_site_rejected"
            ),
          });
        } else {
          results.push({ leaveId, message: req.t("leave.Invalid_status_value") });
        }
        } finally {
          await releaseLock(leaveLock);
        }
      } catch (itemError: any) {
        results.push({ leaveId, message: itemError?.message || req.t("error.internal_server_error") });
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "leave.Bulk_leave_status_updated",
      results
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get leave details
const getLeaveDetails = async (req: Request, res: Response) => {
  try {
    const { leaveId }:any = req.params;
    const userId = req.user._id;
    const userType = (req.user as UserPayload).userType;
    const companyId: any = await getCompanyId(req);

    const aggregationPipeline = [
      {
        $match: {
          _id: new mongoose.Types.ObjectId(leaveId),
          isDeleted: 0,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "userId",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                companyId: 1,
                userType: 1,
                isActive: 1,
                isDeleted: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: "$userId",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "documents",
          localField: "_id",
          foreignField: "leave",
          as: "document",
          pipeline: [
            { $match: { isDeleted: 0 } },
            {
              $project: {
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "approvedBy",
          foreignField: "_id",
          as: "approvedBy",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: "$approvedBy",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "appliedBy",
          foreignField: "_id",
          as: "appliedByUser",
          pipeline: [{ $project: { name: 1, email: 1 } }],
        },
      },
      {
        $unwind: {
          path: "$appliedByUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "siteActionBy",
          foreignField: "_id",
          as: "siteActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      {
        $unwind: {
          path: "$siteActionByUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "companyActionBy",
          foreignField: "_id",
          as: "companyActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      {
        $unwind: {
          path: "$companyActionByUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "cancelledBy",
          foreignField: "_id",
          as: "cancelledByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      {
        $unwind: {
          path: "$cancelledByUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "companyleavetypes",
          localField: "companyLeaveTypeId",
          foreignField: "_id",
          as: "companyLeaveTypeDoc",
          pipeline: [{ $project: { leaveName: 1 } }],
        },
      },
      {
        $unwind: {
          path: "$companyLeaveTypeDoc",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          leaveName: "$companyLeaveTypeDoc.leaveName",
          siteActionBy: {
            $cond: {
              if: { $ifNull: ["$siteActionByUser._id", false] },
              then: {
                _id: "$siteActionByUser._id",
                name: "$siteActionByUser.name",
                userType: "$siteActionByUser.userType",
              },
              else: null as null,
            },
          },
          companyActionBy: {
            $cond: {
              if: { $ifNull: ["$companyActionByUser._id", false] },
              then: {
                _id: "$companyActionByUser._id",
                name: "$companyActionByUser.name",
                userType: "$companyActionByUser.userType",
              },
              else: null as null,
            },
          },
          cancelledBy: {
            $cond: {
              if: { $ifNull: ["$cancelledByUser._id", false] },
              then: {
                _id: "$cancelledByUser._id",
                name: "$cancelledByUser.name",
                userType: "$cancelledByUser.userType",
              },
              else: null as null,
            },
          },
          appliedBy: {
            $cond: {
              if: { $ifNull: ["$appliedByUser._id", false] },
              then: {
                _id: "$appliedByUser._id",
                name: "$appliedByUser.name",
                email: "$appliedByUser.email",
              },
              else: {},
            },
          },
        },
      },
      {
        $project: {
          isDeleted: 0,
          __v: 0,
          updatedAt: 0,
          appliedByUser: 0,
          siteActionByUser: 0,
          companyActionByUser: 0,
          cancelledByUser: 0,
          companyLeaveTypeDoc: 0,
        },
      },
      {
        $limit: 1,
      },
    ];

    const [leave] = await Leave.aggregate(aggregationPipeline);
    if (!leave) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    if ([UserType.GUARD].includes(userType)) {
      if (String(userId) != String(leave.userId._id)) {
        return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      if (String(companyId) != String((leave.userId as any).companyId)) {
        return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
      }
    } else if (
      userType === UserType.SITE_SUPERVISOR &&
      String(userId) === String(leave.userId?._id ?? leave.userId)
    ) {
      // SS viewing own leave as subject
    } else if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      const guardObjectId =
        leave.userId?._id != null
          ? new mongoose.Types.ObjectId(String(leave.userId._id))
          : leave.userId
            ? new mongoose.Types.ObjectId(String(leave.userId))
            : null;

      if (!guardObjectId) {
        return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
      }

      const siteScopeIds =
        userType === UserType.SITE_MANAGEMENT
          ? [new mongoose.Types.ObjectId(String(userId))]
          : await getSiteSupervisorAssignedSiteIds(userId, companyId);

      const schedulingData = await Scheduling.find({
        siteManagementId: { $in: siteScopeIds },
        assigneeId: guardObjectId,
        isDeleted: 0,
        isCancel: 1,
      })
        .select("fromDate toDate")
        .lean();

      if (!schedulingData.length) {
        return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
      }

      // Match site leave list: company/supervisor on-behalf is visible if guard is scheduled at site.
      // Guard-applied leaves require at least one leave day overlapping an active schedule.
      const appliedByType = Number(leave.appliedByType);
      const isOnBehalfByCompanyOrSupervisor = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(
        appliedByType
      );

      if (!isOnBehalfByCompanyOrSupervisor) {
        const leaveDates = Array.isArray(leave.leaveDate) ? leave.leaveDate : [];
        const hasOverlap = leaveDates.some((ld: any) => {
          const leaveDay = new Date(ld?.date);
          if (Number.isNaN(leaveDay.getTime())) return false;
          return schedulingData.some((sch) => {
            const from = new Date(sch.fromDate);
            const to = new Date(sch.toDate);
            return leaveDay >= from && leaveDay <= to;
          });
        });

        if (!hasOverlap) {
          return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }
      }
    } else {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    const historyDoc = await LeaveEditHistory.findOne({
      leaveId: new mongoose.Types.ObjectId(leaveId),
    })
      .select("history")
      .lean();

    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
    const [leaveWithSalaryFlag] = await attachSalaryReleasedFlagsToLeaves(
      [leave],
      companyId,
      attendanceZone
    );

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_details", {
      ...leaveWithSalaryFlag,
      editHistory: historyDoc?.history ?? [],
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const cancelLeaveHandler = async (req: Request, res: Response) => {
  const leaveIdParam = req.params.leaveId;
  const leaveId = typeof leaveIdParam === "string" ? leaveIdParam : leaveIdParam?.[0];

  if (!leaveId) {
    return prepareErrorResponse(req, res, "validation.leaveId_invalid", StatusCodes.BAD_REQUEST);
  }

  const leaveLock = await acquireLock(buildLeaveActionLockKey(leaveId));
  if (!leaveLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const actor = req.user as UserPayload;

    const leave = await cancelLeaveByActor(leaveId, {
      _id: actor._id,
      userType: actor.userType,
    });

    // Company cancel → notify the leave subject (employee / site supervisor) + related sites.
    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(actor.userType)) {
      const leaveSubject = await User.findById(leave.userId).select("name userType companyId");
      if (leaveSubject) {
        await sendLeaveCancelNotifications({
          guard: leaveSubject,
          leave,
          cancelledBy: actor,
        });
      }
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_closed", {
      leaveId: leave._id,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(leaveLock);
  }
};

const getSiteLeaveList = async (req: Request, res: Response) => {
  try {
    const { userType, _id: loginUserId } = req.user as UserPayload;
    const requestedPage = parseInt(req.query.page as string);
    const requestedLimit = parseInt(req.query.limit as string);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const { status, startDate, endDate, leaveType, siteStatus, companyStatus } = req.query;
    const companyId: any = await getCompanyId(req);
    const siteLeaveAssigneeTypeRaw = req.query.assigneeUserType
      ? parseInt(String(req.query.assigneeUserType), 10)
      : NaN;
    const siteLeaveAssigneeTypeFilter =
      siteLeaveAssigneeTypeRaw === UserType.GUARD ||
      siteLeaveAssigneeTypeRaw === UserType.SITE_SUPERVISOR
        ? siteLeaveAssigneeTypeRaw
        : undefined;

    const siteScopeIds =
      userType === UserType.SITE_MANAGEMENT
        ? [new Types.ObjectId(String(loginUserId))]
        : await getSiteSupervisorAssignedSiteIds(loginUserId, companyId);

    // Include Guard and Site Supervisor subjects assigned to the site scope.
    const subjectIds = await getLeaveSubjectUserIdsAssignedToSites(siteScopeIds, companyId);

    if (!subjectIds.length) {
      return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.No_scheduling_found", []);
    }

    const query: any = {
      isDeleted: 0,
      userId: { $in: subjectIds },
    };

    const siteLeaveSiteStatusFilter = parseOptionalLeaveStatusQuery(siteStatus);
    applyLeaveListStatusFilters(query, {
      status: parseOptionalLeaveStatusQuery(status),
      siteStatus: undefined,
      companyStatus: parseOptionalLeaveStatusQuery(companyStatus),
    });

    if (leaveType) {
      query.leaveType = Number(leaveType);
    }

    if (startDate && endDate) {
      const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
      const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
      const startDateUTC = moment
        .tz(startDate as string, "YYYY-MM-DD", true, attendanceZone)
        .startOf("day")
        .toDate();
      const endDateUTC = moment
        .tz(endDate as string, "YYYY-MM-DD", true, attendanceZone)
        .endOf("day")
        .toDate();
      query.leaveDate = {
        $elemMatch: {
          date: {
            $gte: startDateUTC,
            $lte: endDateUTC,
          },
        },
      };
    }

    const pipeline: any[] = [
      { $match: query },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
          pipeline: [{ $project: { name: 1, email: 1, userType: 1, isActive: 1, isDeleted: 1 } }],
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      ...(siteLeaveAssigneeTypeFilter != null
        ? [{ $match: { "user.userType": siteLeaveAssigneeTypeFilter } }]
        : []),
      {
        $addFields: {
          siteStatus: {
            $cond: [
              {
                $and: [
                  { $eq: ["$user.userType", UserType.SITE_SUPERVISOR] },
                  {
                    $eq: [
                      { $ifNull: ["$siteStatus", LeaveApprovalStatus.PENDING] },
                      LeaveApprovalStatus.PENDING,
                    ],
                  },
                ],
              },
              LeaveApprovalStatus.APPROVED,
              "$siteStatus",
            ],
          },
        },
      },
      ...(siteLeaveSiteStatusFilter != null
        ? [{ $match: buildLeaveActorStatusMatch("siteStatus", siteLeaveSiteStatusFilter) }]
        : []),
      {
        $lookup: {
          from: "documents",
          localField: "_id",
          foreignField: "leave",
          as: "document",
          pipeline: [
            { $match: { isDeleted: 0 } },
            {
              $project: {
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "approvedBy",
          foreignField: "_id",
          as: "approvedBy",
          pipeline: [{ $project: { name: 1, email: 1 } }],
        },
      },
      { $unwind: { path: "$approvedBy", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "appliedBy",
          foreignField: "_id",
          as: "appliedByUser",
          pipeline: [{ $project: { name: 1, email: 1 } }],
        },
      },
      { $unwind: { path: "$appliedByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteActionBy",
          foreignField: "_id",
          as: "siteActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$siteActionByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "companyActionBy",
          foreignField: "_id",
          as: "companyActionByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$companyActionByUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "cancelledBy",
          foreignField: "_id",
          as: "cancelledByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      { $unwind: { path: "$cancelledByUser", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          appliedBy: {
            $cond: {
              if: { $ifNull: ["$appliedByUser._id", false] },
              then: {
                _id: "$appliedByUser._id",
                name: "$appliedByUser.name",
                email: "$appliedByUser.email",
              },
              else: {},
            },
          },
          cancelledBy: {
            $cond: {
              if: { $ifNull: ["$cancelledByUser._id", false] },
              then: {
                _id: "$cancelledByUser._id",
                name: "$cancelledByUser.name",
                userType: "$cancelledByUser.userType",
              },
              else: null,
            },
          },
          siteActionBy: {
            $cond: {
              if: { $ifNull: ["$siteActionByUser._id", false] },
              then: {
                _id: "$siteActionByUser._id",
                name: "$siteActionByUser.name",
                userType: "$siteActionByUser.userType",
              },
              else: null,
            },
          },
          companyActionBy: {
            $cond: {
              if: { $ifNull: ["$companyActionByUser._id", false] },
              then: {
                _id: "$companyActionByUser._id",
                name: "$companyActionByUser.name",
                userType: "$companyActionByUser.userType",
              },
              else: null,
            },
          },
        },
      },
      // Join with scheduling and filter by site and guard
      {
        $lookup: {
          from: "schedulings",
          let: { guardId: "$userId", siteIds: siteScopeIds },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$isDeleted", 0] },
                    { $eq: ["$isCancel", 1] },
                    { $in: ["$siteManagementId", "$$siteIds"] },
                    { $eq: ["$assigneeId", "$$guardId"] },
                  ],
                },
              },
            },
            {
              $project: {
                fromDate: 1,
                toDate: 1,
              },
            },
          ],
          as: "schedules",
        },
      },
      // Guard-applied: leave day must fall in an active schedule. Company/supervisor on-behalf: any guard scheduled at site.
      {
        $match: {
          $or: [
            { appliedByType: { $in: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR] } },
            {
              $expr: {
                $gt: [
                  {
                    $size: {
                      $filter: {
                        input: {
                          $map: {
                            input: "$leaveDate",
                            as: "ld",
                            in: {
                              $filter: {
                                input: "$schedules",
                                as: "sch",
                                cond: {
                                  $and: [
                                    { $lte: ["$$ld.date", "$$sch.toDate"] },
                                    { $gte: ["$$ld.date", "$$sch.fromDate"] },
                                  ],
                                },
                              },
                            },
                          },
                        },
                        as: "matchedDates",
                        cond: { $gt: [{ $size: "$$matchedDates" }, 0] },
                      },
                    },
                  },
                  0,
                ],
              },
            },
          ],
        },
      },
      {
        $match: search
          ? {
            $or: [
              { "user.name": { $regex: search, $options: "i" } },
              { "user.email": { $regex: search, $options: "i" } },
            ],
          }
          : {},
      },
      {
        $lookup: {
          from: "companyleavetypes",
          localField: "companyLeaveTypeId",
          foreignField: "_id",
          as: "companyLeaveTypeDoc",
          pipeline: [{ $project: { leaveName: 1, leaveCode: 1 } }],
        },
      },
      { $unwind: { path: "$companyLeaveTypeDoc", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          userId: "$user",
          leaveName: { $ifNull: ["$leaveName", "$companyLeaveTypeDoc.leaveName"] },
          leaveCode: { $ifNull: ["$leaveCode", "$companyLeaveTypeDoc.leaveCode"] },
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          metadata: [{ $count: "total" }, { $addFields: { page: page, limit: limit } }],
          data: hasPagination ? [{ $skip: skip }, { $limit: limit }] : [{ $match: {} }],
        },
      },
      { $unwind: "$metadata" },
      {
        $project: {
          data: 1,
          meta: {
            total: "$metadata.total",
            page: "$metadata.page",
            limit: "$metadata.limit",
          },
        },
      },
    ];
    const [result] = await Leave.aggregate(pipeline);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
    const leavesWithSalaryFlag = await attachSalaryReleasedFlagsToLeaves(
      result?.data || [],
      companyId,
      attendanceZone
    );

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      leavesWithSalaryFlag,
      result?.meta || { total: 0, page: page, limit: limit }
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const fetchLeaveRowsForExport = async (req: Request): Promise<any[]> => {
  let responseBody: any;
  let responseStatus = StatusCodes.OK;
  const captureRes: any = {
    status(code: number) {
      responseStatus = code;
      return this;
    },
    json(payload: any) {
      responseBody = payload;
      return this;
    },
    send(payload: any) {
      responseBody = payload;
      return this;
    },
  };
  const exportReq = Object.assign(
    Object.create(Object.getPrototypeOf(req)),
    req,
    {
      query: { ...req.query, page: undefined, limit: undefined },
      headers: { ...req.headers, env: "test" },
    }
  ) as Request;

  if (
    [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(
      (req.user as UserPayload).userType
    )
  ) {
    await getSiteLeaveList(exportReq, captureRes);
  } else {
    await getLeaveList(exportReq, captureRes);
  }

  if (responseStatus >= StatusCodes.BAD_REQUEST) {
    throw Object.assign(new Error(responseBody?.error || "Unable to export leave list"), {
      statusCode: responseStatus,
    });
  }
  return Array.isArray(responseBody?.data) ? responseBody.data : [];
};

const exportLeaveList = async (req: Request, res: Response) => {
  try {
    const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
    if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
      return prepareErrorResponse(
        req,
        res,
        "leave.export.invalid_export_type",
        StatusCodes.BAD_REQUEST
      );
    }

    const user = req.user as UserPayload;
    const companyId: any = await getCompanyId(req);
    const timezone = resolveAttendanceZone(
      await getCompanyAttendanceTimezone(String(companyId))
    );
    const leaves = await fetchLeaveRowsForExport(req);
    const lng = resolveExportLanguage(req);
    const fixedT = getExportT(req, lng);
    const t = (key: string, options?: Record<string, unknown>): string =>
      String(fixedT(key, options as any));
    const owner = await User.findById(
      [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(user.userType)
        ? user._id
        : companyId
    )
      .select("name")
      .lean();
    const companyName = owner?.name || "Company System";
    const rows = leaves.map((leave, index) =>
      buildLeaveExportRow(
        [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(user.userType) &&
          !leave.siteName
          ? { ...leave, siteName: companyName }
          : leave,
        index,
        timezone,
        t,
        lng
      )
    );
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const dateFilter =
      startDate && endDate
        ? t("leave.export.date_range_from_till", {
          from: localizeExportDigits(
            moment(startDate).locale(lng).format("DD-MM-YYYY"),
            lng
          ),
          to: localizeExportDigits(
            moment(endDate).locale(lng).format("DD-MM-YYYY"),
            lng
          ),
        })
        : t("leave.export.all_time");
    const generatedAt = localizeExportDigits(
      moment().tz(timezone).locale(lng).format("DD-MM-YYYY HH:mm"),
      lng
    );
    const exportLabel = (key: string, fallback: string) => {
      const value = t(key);
      return !value || value === key ? fallback : value;
    };
    const labels = {
      reportTitle: exportLabel("leave.export.report_title", "Leave List Report"),
      generatedOn: t("leave.export.generated_on", { datetime: generatedAt }),
      totalRecords: t("leave.export.total_records", {
        count: localizeExportDigits(rows.length, lng),
      }),
      id: exportLabel("leave.export.id", "ID"),
      employee: exportLabel("leave.export.employee", "Employee"),
      site: exportLabel(
        "leave.export.site_supervisor",
        exportLabel("leave.export.site", "Site Supervisor")
      ),
      appliedBy: exportLabel("leave.export.applied_by", "Applied by"),
      leaveType: exportLabel("leave.export.leave_type", "Leave type"),
      duration: exportLabel("leave.export.duration", "Duration"),
      startDate: exportLabel("leave.export.start_date", "Start date"),
      endDate: exportLabel("leave.export.end_date", "End date"),
      createdDate: exportLabel("leave.export.applied_on", "Applied on"),
      siteApproval: exportLabel(
        "leave.export.site_supervisor_approval",
        exportLabel("leave.export.site_approval", "Site Supervisor Approval")
      ),
      companyApproval: exportLabel("leave.export.company_approval", "Company approval"),
      noRecords: exportLabel("leave.export.no_records", "No leave records found"),
    };
    const headers = [
      labels.id,
      labels.employee,
      labels.site,
      labels.appliedBy,
      labels.leaveType,
      labels.duration,
      labels.startDate,
      labels.endDate,
      labels.createdDate,
      labels.siteApproval,
      labels.companyApproval,
    ];

    if (exportType === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.reportTitle);
      [8, 22, 22, 22, 22, 22, 14, 14, 14, 16, 18].forEach((width, index) => {
        sheet.getColumn(index + 1).width = width;
      });
      sheet.addRow([]);
      const companyRow = sheet.addRow([companyName]);
      sheet.mergeCells(companyRow.number, 1, companyRow.number, 11);
      companyRow.getCell(1).font = { bold: true, size: 12 };
      companyRow.getCell(1).alignment = { vertical: "middle", wrapText: false };
      companyRow.height = 20;
      const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
      sheet.mergeCells(titleRow.number, 1, titleRow.number, 10);
      titleRow.getCell(1).font = { bold: true, size: 10 };
      titleRow.getCell(1).alignment = { vertical: "middle", wrapText: false };
      titleRow.getCell(11).value = labels.totalRecords;
      titleRow.getCell(11).font = { bold: true, size: 10 };
      titleRow.getCell(11).alignment = {
        horizontal: "right",
        vertical: "middle",
        wrapText: false,
      };
      titleRow.height = 20;
      const generatedRow = sheet.addRow([labels.generatedOn]);
      sheet.mergeCells(generatedRow.number, 1, generatedRow.number, 10);
      generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };
      generatedRow.getCell(1).alignment = { vertical: "middle", wrapText: false };
      generatedRow.height = 18;
      sheet.addRow([]);

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = {
        wrapText: true,
        vertical: "middle",
        horizontal: "center",
      };
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });

      if (!rows.length) {
        const noRecordsRow = sheet.addRow([labels.noRecords]);
        sheet.mergeCells(noRecordsRow.number, 1, noRecordsRow.number, 11);
      } else {
        rows.forEach((row) => {
          sheet.addRow([
            row.id,
            row.employee,
            row.site,
            row.appliedBy,
            row.leaveType,
            row.duration,
            row.startDate,
            row.endDate,
            row.createdDate,
            row.siteApproval,
            row.companyApproval,
          ]);
        });
      }
      sheet.eachRow((row) => {
        if (row.number > headerRow.number) {
          row.alignment = { vertical: "middle", wrapText: true };
        }
      });

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="leave-list-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    }

    const html = await ejs.renderFile(
      path.join(__dirname, "../../views/leaveListReport.ejs"),
      {
        rows,
        companyName,
        dateFilter,
        labels,
        isRtl: isRtlLanguage(lng),
      }
    );
    const browser = await launchPuppeteerBrowser();
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
      });
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="leave-list-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
    } finally {
      await browser.close();
    }
  } catch (error: any) {
    console.error("Export leave list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

async function createDocuments(
  docs: any[],
  userId: Types.ObjectId,
  leaveId: Types.ObjectId
): Promise<string[]> {
  if (!Array.isArray(docs) || docs.length === 0) {
    return [];
  }

  const documentPromises = docs.map((doc) =>
    UserDocument.create({
      name: doc.name,
      fileUrl: doc.path,
      fileType: doc.type,
      fileSize: doc.size,
      thumbnail: doc.thumbnail,
      type: UserDocumentType.LEAVE_DOC,
      user: userId,
      leave: leaveId,
    })
  );
  const createdDocuments = await Promise.all(documentPromises);
  return createdDocuments.map((doc) => doc._id.toString());
}

async function removeDocuments(docIds: string[], userId: string) {
  await removeDocumentsUploadHelper(docIds, userId, UserDocumentType.LEAVE_DOC);
}

export default {
  applyLeave,
  getLeaveList,
  handleLeaveApproval,
  cancelLeaveHandler,
  bulkLeaveApproval,
  getLeaveDetails,
  getSiteLeaveList,
  exportLeaveList,
};
