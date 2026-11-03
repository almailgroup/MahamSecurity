import { Request, Response } from "express";
import { Scheduling } from "../../models/schedulingModel";
import { Task } from "../../models/taskModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { TaskStatus, TaskActiveStatus } from "../../utils/enum";
import { StatusCodes } from "http-status-codes";
import mongoose, { Types } from "mongoose";
import {
  findActiveUserByCompany,
  findShiftByCompany,
  getCompanyAttendanceTimezone,
  getCompanyId,
} from "../../utils/helper/userHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { CheckConflictOptions, PopulatedShift } from "../../utils/interface/scheduling";
import { throwError } from "../../utils/handler/errorHandler";
import { LeaveStatus, UserType } from "../../utils/enum";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { Instruction } from "../../models/instructionModel";
import { updateDailyAttendanceForSchedule, recalculateGrossMinutesIfShiftNotStarted } from "../../utils/helper/dailyAttendanceHelper";
import moment from "moment-timezone";
import { sendSchedulingNotification } from "../../utils/helper/notificationHelper";
import { findScheduleTheGuardOpens } from "../../utils/helper/attendanceGraceHelper";
import { UserPayload } from "../../utils/interface/user";
import { Shifting } from "../../models/shiftingModel";
import { Attendance } from "../../models/attendanceModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { AvailabilitySetting } from "../../models/availabilitySettingModel";
import { Leave } from "../../models/leaveModel";
import { determineAttendanceStatus } from "../../cronjobs/dailyAttendanceCronService";
import { isGuardUserWeekoffOnDate } from "../../utils/helper/weekoffPlanHelper";
import { User } from "../../models/userModel";
import {
  buildEmployeeAvailabilityRows,
  filterEmployeeAvailabilityRows,
  sortEmployeeAvailabilityRowsByDaysLeft,
  type EmployeeAvailabilityRow,
} from "../../utils/helper/employeeAvailabilityHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
  handleGuardSiteChangeForChat,
  handleSiteSupervisorReassignedForChat,
} from "../../utils/helper/chatSiteChangeHelper";
import { resolveShiftForTimes } from "../../utils/helper/shiftResolveHelper";
import { io } from "../../server";

const normalizeAssigneeUserType = (value: unknown): number => {
  const n = Number(value);
  if (n === UserType.SITE_SUPERVISOR) return UserType.SITE_SUPERVISOR;
  return UserType.GUARD;
};

const isGuardAssignee = (assigneeUserType: number) => assigneeUserType === UserType.GUARD;

/** Guards and Site Supervisors both get daily attendance synced from schedules. */
const isAttendanceAssignee = (assigneeUserType: number) =>
  assigneeUserType === UserType.GUARD || assigneeUserType === UserType.SITE_SUPERVISOR;

const syncGuardSiteAndStopChats = async (
  guardUserId: string,
  newSiteManagementId: string | mongoose.Types.ObjectId
) => {
  const guard = await Guard.findOne({ user: guardUserId }).select("siteManagementId").lean();
  const previousSiteId = guard?.siteManagementId ? String(guard.siteManagementId) : null;
  const newSiteId = String(newSiteManagementId);
  if (previousSiteId === newSiteId) return;

  await Guard.findOneAndUpdate(
    { user: guardUserId },
    { $set: { siteManagementId: newSiteManagementId } }
  );
  await handleGuardSiteChangeForChat({
    guardUserId: String(guardUserId),
    previousSiteId,
    newSiteId,
    io,
  });
};

/**
 * When an SS schedule starts (or covers today), add the schedule site to
 * siteManagementIds without removing existing assignments, then resume chats.
 */
const ensureSiteSupervisorAssignedToScheduleSite = async (
  siteSupervisorUserId: string,
  companyId: string | mongoose.Types.ObjectId,
  siteManagementId: string | mongoose.Types.ObjectId
) => {
  const siteId = String(siteManagementId);
  if (!siteId || !Types.ObjectId.isValid(siteId)) return;

  const profile = await SiteSupervisor.findOne({
    user: new Types.ObjectId(String(siteSupervisorUserId)),
    companyId: new Types.ObjectId(String(companyId)),
  })
    .select("siteManagementIds")
    .lean();
  if (!profile) return;

  const alreadyAssigned = (profile.siteManagementIds || []).some((id) => String(id) === siteId);
  if (alreadyAssigned) return;

  await SiteSupervisor.updateOne(
    { user: new Types.ObjectId(String(siteSupervisorUserId)), companyId: new Types.ObjectId(String(companyId)) },
    { $addToSet: { siteManagementIds: new Types.ObjectId(siteId) } }
  );
  await handleSiteSupervisorReassignedForChat({
    siteSupervisorUserId: String(siteSupervisorUserId),
    addedSiteManagementIds: [siteId],
    io,
  });
};

const toUtcStartOfLocalDay = (dateValue: string | Date, timezone: string) =>
  moment.tz(dateValue, timezone).startOf("day").utc().toDate();

const toUtcEndOfLocalDay = (dateValue: string | Date, timezone: string) =>
  moment.tz(dateValue, timezone).endOf("day").utc().toDate();

// Create Scheduling
async function createScheduling(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const siteManagementId = (req.body.siteManagementId || req.body.siteId) as string;
    const { shiftId, fromDate, toDate, instructions } = req.body;
    const assigneeId = req.body.assigneeId as string;
    const assigneeUserType = normalizeAssigneeUserType(req.body.assigneeUserType);
    const { _id: assignedBy, userType } = req.user as UserPayload;

    // Fetch shift details
    const shift = await Shifting.findById(shiftId);
    // Check if scheduling is for today
    const now = moment.tz(companyTimezone);
    const today = now.clone().startOf("day");
    const schedulingDate = moment.tz(fromDate, companyTimezone).startOf("day");
    if (schedulingDate.isSame(today, "day")) {
      // Combine today's date with shift start time
      const shiftStartDateTime = moment.tz(
        `${today.format("YYYY-MM-DD")} ${shift.startTime}`,
        "YYYY-MM-DD HH:mm",
        companyTimezone
      );
      if (now.isAfter(shiftStartDateTime)) {
        return throwError("scheduling.Cannot_schedule_for_today", StatusCodes.BAD_REQUEST);
      }
    }

    // Convert dates to UTC start of day
    const utcFromDate = toUtcStartOfLocalDay(fromDate, companyTimezone);
    const utcToDate = toUtcEndOfLocalDay(toDate, companyTimezone);

    // validate body
    await validateSchedulingData(companyId, {
      shiftId: shiftId,
      assigneeId,
      siteManagementId,
      fromDate: utcFromDate,
      assigneeUserType,
    });

    const hasConflict = await checkGuardShiftConflict({
      assigneeId,
      shiftId,
      fromDate: utcFromDate,
      toDate: utcToDate,
    });
    if (hasConflict) return throwError("scheduling.Conflict_guard_shift", StatusCodes.NOT_FOUND);

    // Validate instructions if provided
    await validateInstructions(instructions, siteManagementId);

    // Create scheduling
    const scheduling = await Scheduling.create({
      companyId,
      shiftId,
      assigneeId,
      assigneeUserType,
      siteManagementId,
      assignedBy,
      fromDate: utcFromDate,
      toDate: utcToDate,
      instructions: instructions || [],
    });

    // When schedule starts today: sync Guard primary site; add site to SS assignments
    if (schedulingDate.isSame(today, "day")) {
      if (isGuardAssignee(assigneeUserType)) {
        await syncGuardSiteAndStopChats(
          scheduling.assigneeId.toString(),
          String(scheduling.siteManagementId)
        );
      } else if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        await ensureSiteSupervisorAssignedToScheduleSite(
          scheduling.assigneeId.toString(),
          companyId,
          String(scheduling.siteManagementId)
        );
      }
    }
    // Daily attendance for Guard and Site Supervisor assignees
    if (isAttendanceAssignee(assigneeUserType)) {
      await updateDailyAttendanceForSchedule(
        companyId,
        assigneeId,
        scheduling._id.toString(),
        utcFromDate,
        utcToDate
      );
    }

    await sendSchedulingNotification({
      senderId: assignedBy.toString(),
      recipientId: assigneeId,
      senderType: userType,
      recipientType: assigneeUserType,
      scheduling: scheduling,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "scheduling.Scheduling_created");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get All Scheduling
async function getAllScheduling(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();

    const assigneeId = req.query.assigneeId as string;
    const siteId = (req.query.siteManagementId || req.query.siteId) as string;
    const shiftId = req.query.shiftId as string;
    const isCancel = req.query.isCancel as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const assigneeUserTypeRaw = req.query.assigneeUserType as string;

    const match: any = {
      companyId: new Types.ObjectId(companyId),
      isDeleted: 0,
    };

    if (assigneeId && Types.ObjectId.isValid(assigneeId)) match.assigneeId = new Types.ObjectId(assigneeId);
    if (siteId && Types.ObjectId.isValid(siteId)) {
      match.siteManagementId = new Types.ObjectId(siteId);
    }
    if (shiftId && Types.ObjectId.isValid(shiftId)) match.shiftId = new Types.ObjectId(shiftId);
    if (isCancel !== undefined && !isNaN(parseInt(isCancel))) match.isCancel = parseInt(isCancel);
    if (
      assigneeUserTypeRaw !== undefined &&
      assigneeUserTypeRaw !== null &&
      String(assigneeUserTypeRaw).trim() !== "" &&
      !isNaN(parseInt(String(assigneeUserTypeRaw), 10))
    ) {
      const assigneeUserType = parseInt(String(assigneeUserTypeRaw), 10);
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        match.assigneeUserType = UserType.SITE_SUPERVISOR;
      } else if (assigneeUserType === UserType.GUARD) {
        // Legacy rows may omit assigneeUserType; treat missing as Employee
        match.$or = [
          { assigneeUserType: { $exists: false } },
          { assigneeUserType: null },
          { assigneeUserType: UserType.GUARD },
        ];
      }
    }
    if (fromDate || toDate) {
      match.fromDate = {};
      if (fromDate) match.fromDate.$gte = toUtcStartOfLocalDay(fromDate, companyTimezone);
      if (toDate) match.fromDate.$lte = toUtcEndOfLocalDay(toDate, companyTimezone);
    }

    const pipeline: any[] = [
      { $match: match },

      // Populate guard
      {
        $lookup: {
          from: "users",
          localField: "assigneeId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                isDeleted: 1,
                isActive: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // 🔹 Populate company
      // {
      //   $lookup: {
      //     from: "users",
      //     localField: "companyId",
      //     foreignField: "_id",
      //     pipeline: [
      //       {
      //         $project: {
      //           name: 1,
      //           email: 1,
      //           mobile: 1,
      //           profileImage: 1,
      //         },
      //       },
      //     ],
      //     as: "company",
      //   },
      // },
      // { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },

      // 🔹 Populate site
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                isDeleted: 1,
                isActive: 1,
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Populate shift
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                shiftName: 1,
                startTime: 1,
                endTime: 1,
                isDeleted: 1,
                isActive: 1,
              },
            },
          ],
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },

      // Populate instructions
      {
        $lookup: {
          from: "instructions",
          localField: "instructions",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                title: 1,
                description: 1,
              },
            },
          ],
          as: "instructions",
        },
      },

      // Add search filter if search term exists
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "guard.name": { $regex: search, $options: "i" } },
                { "guard.email": { $regex: search, $options: "i" } },
                { "guard.mobile": { $regex: search, $options: "i" } },
                { "site.name": { $regex: search, $options: "i" } },
                { "site.email": { $regex: search, $options: "i" } },
                { "site.mobile": { $regex: search, $options: "i" } },
                { "shift.shiftName": { $regex: search, $options: "i" } },
              ],
            },
          },
        ]
        : []),

      // Pagination and count
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await Scheduling.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get Schedules (Guard's own schedules or Site's schedules)
async function getSchedules(req: Request, res: Response) {
  try {
    const userId = req.user._id;
    const userType = req.user.userType;
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();

    const assigneeId = req.query.assigneeId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const assigneeUserTypeRaw = req.query.assigneeUserType as string;

    // Validate fromDate and toDate
    if (fromDate && toDate) {
      const fromDateObj = toUtcStartOfLocalDay(fromDate, companyTimezone);
      const toDateObj = toUtcEndOfLocalDay(toDate, companyTimezone);

      if (fromDateObj > toDateObj) {
        return throwError("scheduling.FromDate_must_be_less_than_ToDate", StatusCodes.BAD_REQUEST);
      }
    }

    const match: any = {
      isCancel: 1,
      isDeleted: 0,
    };

    const requestedAssigneeUserType =
      assigneeUserTypeRaw !== undefined &&
      assigneeUserTypeRaw !== null &&
      String(assigneeUserTypeRaw).trim() !== "" &&
      !isNaN(parseInt(String(assigneeUserTypeRaw), 10))
        ? parseInt(String(assigneeUserTypeRaw), 10)
        : null;

    // Set filter based on user type
    if (userType === UserType.GUARD) {
      match.assigneeId = new Types.ObjectId(userId);
      match.$or = [
        { assigneeUserType: { $exists: false } },
        { assigneeUserType: UserType.GUARD },
      ];
    } else if (userType === UserType.SITE_MANAGEMENT) {
      match.siteManagementId = new Types.ObjectId(userId);
    } else if (userType === UserType.SITE_SUPERVISOR) {
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
      const ownSchedule = {
        assigneeId: new Types.ObjectId(userId),
        assigneeUserType: UserType.SITE_SUPERVISOR,
      };
      const siteGuardSchedules = {
        siteManagementId: { $in: assignedSiteIds },
        $or: [
          { assigneeUserType: { $exists: false } },
          { assigneeUserType: null },
          { assigneeUserType: UserType.GUARD },
        ],
      };
      // Site supervisor: own shifts, or guards assigned at their sites.
      const scope =
        requestedAssigneeUserType === UserType.SITE_SUPERVISOR
          ? ownSchedule
          : requestedAssigneeUserType === UserType.GUARD
            ? siteGuardSchedules
            : { $or: [siteGuardSchedules, ownSchedule] };
      match.$and = [...(match.$and || []), scope];
    }

    if (
      userType !== UserType.SITE_SUPERVISOR &&
      requestedAssigneeUserType !== null
    ) {
      const assigneeUserType = parseInt(String(assigneeUserTypeRaw), 10);
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        match.assigneeUserType = UserType.SITE_SUPERVISOR;
      } else if (assigneeUserType === UserType.GUARD) {
        match.$and = [
          ...(Array.isArray(match.$and) ? match.$and : []),
          {
            $or: [
              { assigneeUserType: { $exists: false } },
              { assigneeUserType: null },
              { assigneeUserType: UserType.GUARD },
            ],
          },
        ];
      }
    }

    if (assigneeId && Types.ObjectId.isValid(assigneeId)) {
      match.assigneeId = new Types.ObjectId(assigneeId);
    }

    // Date range filter
    if (fromDate || toDate) {
      if (fromDate && toDate) {
        const utcFromDate = toUtcStartOfLocalDay(fromDate, companyTimezone);
        const utcToDate = toUtcEndOfLocalDay(toDate, companyTimezone);
        match.$and = [
          ...(match.$and || []),
          {
            $or: [
              { fromDate: { $gte: utcFromDate, $lte: utcToDate } },
              { toDate: { $gte: utcFromDate, $lte: utcToDate } },
              {
                fromDate: { $lte: utcFromDate },
                toDate: { $gte: utcToDate },
              },
            ],
          },
        ];
      } else if (fromDate) {
        match.fromDate = { $gte: toUtcStartOfLocalDay(fromDate, companyTimezone) };
      } else if (toDate) {
        match.toDate = { $lte: toUtcEndOfLocalDay(toDate, companyTimezone) };
      }
    }

    const pipeline: any[] = [
      { $match: match },

      // Populate site
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                location: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Populate guard
      {
        $lookup: {
          from: "users",
          localField: "assigneeId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // Populate shift
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },

      // Populate instructions
      {
        $lookup: {
          from: "instructions",
          localField: "instructions",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                title: 1,
                description: 1,
              },
            },
          ],
          as: "instructions",
        },
      },

      // Add search filter if search term exists
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "site.name": { $regex: search, $options: "i" } },
                { "guard.name": { $regex: search, $options: "i" } },
                { "shift.shiftName": { $regex: search, $options: "i" } },
              ],
            },
          },
        ]
        : []),

      // Pagination and count
      {
        $facet: {
          data: [
            { $sort: { fromDate: 1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await Scheduling.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Validate running scheduling update
async function validateRunningSchedulingUpdate(
  scheduling: any,
  updateData: {
    shiftId?: string;
    assigneeId?: string;
    fromDate?: Date;
    toDate?: Date;
    isValidDate?: boolean;
  },
  timezone: string
): Promise<{ isRunning: boolean; allowedUpdates: Partial<typeof updateData> }> {
  const todayLocal = moment.tz(timezone).startOf("day");
  const fromLocal = moment(scheduling.fromDate).tz(timezone).startOf("day");
  const toLocal = moment(scheduling.toDate).tz(timezone).startOf("day");

  const originalIsRunning =
    fromLocal.isSameOrBefore(todayLocal, "day") && toLocal.isSameOrAfter(todayLocal, "day");

  if (!originalIsRunning) {
    return { isRunning: false, allowedUpdates: updateData }; // allow full update
  }

  const allowedUpdates: any = {};

  // From date is locked once the schedule has started (today or earlier).

  // Allow ending today or extending into the future (past end dates are blocked).
  if (
    updateData.toDate &&
    moment(updateData.toDate).tz(timezone).startOf("day").isSameOrAfter(todayLocal, "day")
  ) {
    allowedUpdates.toDate = updateData.toDate;
  }

  // Same calendar from-date submitted again → allow other field updates when no attendance.
  if (
    updateData.fromDate &&
    moment(updateData.fromDate).tz(timezone).startOf("day").isSame(fromLocal, "day")
  ) {
    allowedUpdates.isValidDate = true;
  }

  return { isRunning: true, allowedUpdates };
}

// Update Scheduling
async function updateScheduling(req: Request, res: Response) {
  try {
    const siteManagementId = (req.body.siteManagementId || req.body.siteId) as string;
    const { schedulingId, shiftId, fromDate, toDate, instructions } = req.body;
    const assigneeId = req.body.assigneeId as string | undefined;
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const bodyAssigneeUserType =
      req.body.assigneeUserType !== undefined && req.body.assigneeUserType !== null
        ? normalizeAssigneeUserType(req.body.assigneeUserType)
        : undefined;

    // Fetch shift details
    const shift = await Shifting.findById(shiftId);

    const utcFromDate = fromDate ? toUtcStartOfLocalDay(fromDate, companyTimezone) : undefined;
    const utcToDate = toDate ? toUtcEndOfLocalDay(toDate, companyTimezone) : undefined;
    if (utcFromDate && utcToDate && utcFromDate > utcToDate) {
      return throwError("scheduling.FromDate_must_be_less_than_ToDate", StatusCodes.BAD_REQUEST);
    }

    // Find scheduling
    const scheduling = await Scheduling.findOne({
      _id: new Types.ObjectId(schedulingId),
      companyId: new Types.ObjectId(companyId),
      // isCancel: 1,
      isDeleted: 0,
    });

    if (!scheduling) return throwError("scheduling.Scheduling_Not_found", StatusCodes.NOT_FOUND);
    if (scheduling.isCancel === 2) {
      return throwError(
        "scheduling.Cannot_update_cancelled_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    // Create-oriented rule: block only when fromDate is newly moved to today and that
    // shift has already started. Extending toDate (or other edits) on an already-started
    // schedule must not hit this check — fromDate is often still "today" in that case.
    const now = moment.tz(companyTimezone);
    const today = now.clone().startOf("day");
    const newFromLocal = utcFromDate
      ? moment(utcFromDate).tz(companyTimezone).startOf("day")
      : null;
    const existingFromLocal = moment(scheduling.fromDate).tz(companyTimezone).startOf("day");
    const fromDateChangingToToday =
      !!newFromLocal &&
      newFromLocal.isSame(today, "day") &&
      !newFromLocal.isSame(existingFromLocal, "day");

    if (fromDateChangingToToday && shift?.startTime) {
      const shiftStartDateTime = moment.tz(
        `${today.format("YYYY-MM-DD")} ${shift.startTime}`,
        "YYYY-MM-DD HH:mm",
        companyTimezone
      );
      if (now.isAfter(shiftStartDateTime)) {
        return throwError("scheduling.Cannot_schedule_for_today", StatusCodes.BAD_REQUEST);
      }
    }

    // Validate instructions if provided
    await validateInstructions(instructions, siteManagementId);

    // Check if it's a running scheduling update
    const { isRunning, allowedUpdates } = await validateRunningSchedulingUpdate(scheduling, {
      shiftId,
      assigneeId,
      fromDate: utcFromDate,
      toDate: utcToDate,
    }, companyTimezone);
    if (isRunning) {
      const todayStart = moment.tz(companyTimezone).startOf("day").utc().toDate();
      const todayEnd = moment.tz(companyTimezone).endOf("day").utc().toDate();

      // Check if attendance already exists for today
      const attendance = await Attendance.findOne({
        schedulingId,
        checkIn: { $gte: todayStart, $lte: todayEnd }, // Check if attendance exists for today
        isDeleted: 0,
      });

      // Apply updates to scheduling
      if (allowedUpdates.toDate) scheduling.toDate = allowedUpdates.toDate;
      if (instructions) scheduling.instructions = instructions;
      const previousShiftId = scheduling.shiftId?.toString();
      const isUpdateFromDate = moment(utcFromDate).isSame(scheduling?.fromDate);
      if (
        attendance &&
        (!isUpdateFromDate ||
          shiftId !== scheduling.shiftId.toString() ||
          assigneeId !== scheduling.assigneeId.toString() ||
          siteManagementId !== scheduling.siteManagementId.toString())
      ) {
        return throwError("scheduling.Cannot_update_running_scheduling", StatusCodes.CONFLICT);
      } else if (!attendance) {
        // Only update assignment/shift if guard has not checked in today
        if (allowedUpdates.fromDate) scheduling.fromDate = allowedUpdates.fromDate;

        const fromUnchanged =
          !utcFromDate ||
          moment(utcFromDate)
            .tz(companyTimezone)
            .startOf("day")
            .isSame(moment(scheduling.fromDate).tz(companyTimezone).startOf("day"), "day");

        // Allow shift/guard/site change when from-date is unchanged (or explicitly validated)
        if (allowedUpdates?.isValidDate || fromUnchanged) {
          if (assigneeId) scheduling.assigneeId = assigneeId as any;
          if (siteManagementId) scheduling.siteManagementId = siteManagementId as any;
          if (shiftId) scheduling.shiftId = shiftId;
        }
      }

      await scheduling.save();

      // Running schedule already covers today — ensure SS has this site assigned
      if (
        normalizeAssigneeUserType((scheduling as any).assigneeUserType) === UserType.SITE_SUPERVISOR &&
        scheduling.siteManagementId
      ) {
        await ensureSiteSupervisorAssignedToScheduleSite(
          scheduling.assigneeId.toString(),
          companyId,
          String(scheduling.siteManagementId)
        );
      }

      const isTodayOutsideRange =
        moment(todayStart).isBefore(moment(utcFromDate).startOf("day")) ||
        moment(todayStart).isAfter(moment(utcToDate).endOf("day"));

      if (isTodayOutsideRange) {
        const [holiday, /*availabilitySetting,*/ leave, schedule] = await Promise.all([
          HolidaySetting.findOne({ user: companyId, date: todayStart }),
          // AvailabilitySetting.findOne({ user: companyId }),
          Leave.findOne({
            userId: assigneeId,
            leaveDate: {
              $elemMatch: {
                date: { $gte: todayStart, $lte: todayEnd },
              },
            },
            status: LeaveStatus.APPROVED,
            isDeleted: 0,
          }),
          Scheduling.findOne({
            assigneeId,
            fromDate: { $lte: todayStart },
            toDate: { $gte: todayStart },
            isCancel: 1,
            isDeleted: 0,
          }),
        ]);

        // const isCompanyAvailable =
        //   availabilitySetting?.days.includes(moment(todayStart).day()) || false;

        const onWeekoff = await isGuardUserWeekoffOnDate(assigneeId, todayStart);
        const isCompanyAvailable = !onWeekoff;

        const autoAttendanceStatus = determineAttendanceStatus(
          leave,
          holiday,
          isCompanyAvailable,
          schedule
        );

        await DailyAttendance.updateMany(
          { scheduleId: schedulingId },
          {
            $set: {
              scheduleId: null,
              autoAttendanceStatus,
              leaveId: leave?._id ?? null,
              holidayId: holiday?._id ?? null,
              grossMinutes: 0,
            },
          }
        );
      } else {
        await updateDailyAttendanceForSchedule(
          companyId,
          scheduling.assigneeId.toString(),
          scheduling._id.toString(),
          scheduling.fromDate,
          scheduling.toDate
        );
        // Refresh gross hours from the new shift when today's shift has not started
        await recalculateGrossMinutesIfShiftNotStarted({
          companyId,
          timezone: companyTimezone,
          schedulingId: scheduling._id.toString(),
        });
      }

      const shiftChanged =
        Boolean(shiftId) && previousShiftId && shiftId.toString() !== previousShiftId;
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        shiftChanged
          ? "scheduling.Scheduling_updated_shift_future_only"
          : "scheduling.Scheduling_updated"
      );
    }

    // For non-running scheduling, proceed with normal update
    // Final values for validation and conflict check
    const finalFromDate = utcFromDate || scheduling.fromDate;
    const finalToDate = utcToDate || scheduling.toDate;
    const finalAssigneeId = assigneeId || scheduling.assigneeId;
    const finalAssigneeUserType =
      bodyAssigneeUserType ??
      normalizeAssigneeUserType((scheduling as any).assigneeUserType);
    const previousShiftId = scheduling.shiftId?.toString();

    // validate only the fields provided
    await validateSchedulingData(companyId, {
      shiftId: shiftId,
      assigneeId: String(finalAssigneeId),
      siteManagementId,
      fromDate: finalFromDate,
      assigneeUserType: finalAssigneeUserType,
    });

    // Use either new or existing values for conflict check
    const finalShiftId = String(shiftId || previousShiftId || "");
    if (!finalShiftId) {
      return throwError("scheduling.Shift_not_found", StatusCodes.BAD_REQUEST);
    }
    const hasConflict = await checkGuardShiftConflict({
      assigneeId: finalAssigneeId,
      shiftId: finalShiftId,
      fromDate: finalFromDate,
      toDate: finalToDate,
      schedulingId, // exclude current scheduling
    });

    if (hasConflict) {
      return throwError("scheduling.Conflict_guard_shift", StatusCodes.CONFLICT);
    }

    // Proceed with update if no conflict
    if (shiftId) scheduling.shiftId = shiftId;
    if (assigneeId) scheduling.assigneeId = assigneeId as any;
    if (siteManagementId) scheduling.siteManagementId = siteManagementId as any;
    if (utcFromDate) scheduling.fromDate = utcFromDate;
    if (utcToDate) scheduling.toDate = utcToDate;
    if (instructions) scheduling.instructions = instructions;
    (scheduling as any).assigneeUserType = finalAssigneeUserType;

    await scheduling.save();

    // If schedule covers today, sync Guard site / add SS site assignment
    const todayStartForSync = moment.tz(companyTimezone).startOf("day");
    const coversToday =
      moment(scheduling.fromDate).tz(companyTimezone).startOf("day").isSameOrBefore(todayStartForSync, "day") &&
      moment(scheduling.toDate).tz(companyTimezone).startOf("day").isSameOrAfter(todayStartForSync, "day");
    if (coversToday) {
      if (isGuardAssignee(finalAssigneeUserType)) {
        await syncGuardSiteAndStopChats(
          scheduling.assigneeId.toString(),
          String(scheduling.siteManagementId)
        );
      } else if (finalAssigneeUserType === UserType.SITE_SUPERVISOR) {
        await ensureSiteSupervisorAssignedToScheduleSite(
          scheduling.assigneeId.toString(),
          companyId,
          String(scheduling.siteManagementId)
        );
      }
    }

    // Attendance updates for Guard and Site Supervisor assignees
    if (isAttendanceAssignee(finalAssigneeUserType)) {
      await updateDailyAttendanceForSchedule(
        companyId,
        scheduling.assigneeId.toString(),
        scheduling._id.toString(),
        scheduling.fromDate,
        scheduling.toDate
      );
      await recalculateGrossMinutesIfShiftNotStarted({
        companyId,
        timezone: companyTimezone,
        schedulingId: scheduling._id.toString(),
      });
    }

    const shiftChanged =
      Boolean(shiftId) && previousShiftId && shiftId.toString() !== previousShiftId;
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      shiftChanged
        ? "scheduling.Scheduling_updated_shift_future_only"
        : "scheduling.Scheduling_updated"
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function hasSameDayCheckIn(schedulingId: string, timezone: string): Promise<boolean> {
  const attendance = await Attendance.find({
    schedulingId: new Types.ObjectId(schedulingId),
    checkIn: { $exists: true, $ne: null },
    isDeleted: 0,
  });

  const today = moment.tz(timezone).startOf("day");

  return attendance.some((att) => moment.tz(att.checkIn, timezone).isSame(today, "day"));
}

// Cancel Scheduling
async function cancelScheduling(req: Request, res: Response) {
  try {
    const schedulingId = req.query.schedulingId as string;
    if (!mongoose.Types.ObjectId.isValid(schedulingId))
      return throwError("validation.schedulingId_invalid", StatusCodes.NOT_FOUND);

    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const scheduling = await Scheduling.findOne({
      _id: new Types.ObjectId(schedulingId),
      companyId: new Types.ObjectId(companyId),
      isDeleted: 0,
    });
    if (!scheduling) return throwError("scheduling.Scheduling_Not_found", StatusCodes.NOT_FOUND);

    // If schedule is already inactive/cancelled, prevent activating it back
    if (scheduling.isCancel === 2) {
      return throwError("scheduling.Cannot_reactivate_cancelled_scheduling", StatusCodes.BAD_REQUEST);
    }

    // Toggle isCancel status
    const newIsCancelStatus = scheduling.isCancel === 1 ? 2 : 1;

    //Check if scheduling is in the past
    const currentDate = moment().utc();
    if (moment(scheduling.toDate).isBefore(currentDate)) {
      return throwError(
        newIsCancelStatus === 1
          ? "scheduling.Cannot_active_past_scheduling"
          : "scheduling.Cannot_cancel_past_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }
    if (newIsCancelStatus === 1) {
      // check assignee, site and shift
      await validateSchedulingData(companyId, {
        shiftId: scheduling?.shiftId.toString(),
        assigneeId: scheduling?.assigneeId.toString(),
        siteManagementId: scheduling?.siteManagementId.toString(),
        fromDate: scheduling.fromDate,
        assigneeUserType: normalizeAssigneeUserType((scheduling as any).assigneeUserType),
      });

      const hasConflict = await checkGuardShiftConflict({
        assigneeId: scheduling.assigneeId,
        shiftId: scheduling.shiftId,
        fromDate: scheduling.fromDate,
        toDate: scheduling.toDate,
        schedulingId: scheduling._id.toString(),
      });
      if (hasConflict) return throwError("scheduling.Conflict_guard_shift", StatusCodes.NOT_FOUND);
      if (isAttendanceAssignee(normalizeAssigneeUserType((scheduling as any).assigneeUserType))) {
        await updateDailyAttendanceForSchedule(
          companyId,
          scheduling.assigneeId.toString(),
          scheduling._id.toString(),
          scheduling.fromDate,
          scheduling.toDate
        );
      }
      await Task.updateMany(
        { scheduleId: scheduling._id, userType: UserType.GUARD },
        { status: TaskActiveStatus.ACTIVE }
      );
    } else {
      // Check if guard has already checked in and out for this scheduling
      if (await hasSameDayCheckIn(scheduling._id.toString(), companyTimezone)) {
        return throwError(
          "scheduling.Cannot_deactive_same_day_checkin_checkout",
          StatusCodes.BAD_REQUEST
        );
      }
      // Update daily attendance records for cancelled schedule (Guard + Site Supervisor)
      if (isAttendanceAssignee(normalizeAssigneeUserType((scheduling as any).assigneeUserType))) {
        await updateDailyAttendanceForSchedule(
          companyId,
          scheduling.assigneeId.toString(),
          scheduling._id.toString(),
          scheduling.fromDate,
          scheduling.toDate,
          newIsCancelStatus === 2 // isCancelled = true
        );
      }

      // Cancel associated tasks and scheduled tasks since the schedule is cancelled/inactive
      await Task.updateMany(
        { scheduleId: scheduling._id, userType: UserType.GUARD },
        { status: TaskActiveStatus.INACTIVE }
      );
      await ScheduledTask.updateMany(
        {
          scheduleId: scheduling._id,
          userType: UserType.GUARD,
          status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] }
        },
        {
          status: TaskStatus.CANCELED
        }
      );
    }

    scheduling.isCancel = newIsCancelStatus;
    await scheduling.save();
    
    // Cancel associated tasks and scheduled tasks since the schedule is deleted
    await Task.updateMany(
      { scheduleId: scheduling._id, userType: UserType.GUARD },
      { status: TaskActiveStatus.INACTIVE }
    );
    await ScheduledTask.updateMany(
      {
        scheduleId: scheduling._id,
        userType: UserType.GUARD,
        status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] }
      },
      {
        status: TaskStatus.CANCELED
      }
    );

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      newIsCancelStatus === 2
        ? "scheduling.Scheduling_cancelled_successfully"
        : "scheduling.Scheduling_activated_successfully"
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete Scheduling
async function deleteScheduling(req: Request, res: Response) {
  try {
    const schedulingId = req.query.schedulingId as string;
    if (!mongoose.Types.ObjectId.isValid(schedulingId)) {
      return res.status(400).json({ message: req.t("validation.schedulingId_invalid") });
    }

    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);

    const scheduling = await Scheduling.findOne({
      _id: new Types.ObjectId(schedulingId),
      companyId: new Types.ObjectId(companyId),
      isDeleted: 0,
    });

    if (!scheduling) {
      return throwError("scheduling.Scheduling_Not_found", StatusCodes.NOT_FOUND);
    }

    const scheduleStart = moment(scheduling.fromDate).tz(companyTimezone).startOf("day");
    const today = moment.tz(companyTimezone).startOf("day");
    if (scheduleStart.isSameOrBefore(today)) {
      return throwError(
        "scheduling.Cannot_delete_started_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    // Check if guard has already checked in and out for this scheduling
    if (await hasSameDayCheckIn(scheduling._id.toString(), companyTimezone)) {
      return throwError(
        "scheduling.Cannot_delete_same_day_checkin_checkout",
        StatusCodes.BAD_REQUEST
      );
    }

    // Soft delete scheduling
    scheduling.isDeleted = 1;
    await scheduling.save();

    if (isAttendanceAssignee(normalizeAssigneeUserType((scheduling as any).assigneeUserType))) {
      await updateDailyAttendanceForSchedule(
        companyId,
        scheduling.assigneeId.toString(),
        scheduling._id.toString(),
        scheduling.fromDate,
        scheduling.toDate,
        true // isCancelled = true
      );
    }

    // Cancel associated tasks and scheduled tasks since the schedule is deleted
    await Task.updateMany(
      { scheduleId: scheduling._id, userType: UserType.GUARD },
      { status: TaskActiveStatus.INACTIVE }
    );
    await ScheduledTask.updateMany(
      {
        scheduleId: scheduling._id,
        userType: UserType.GUARD,
        status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] }
      },
      {
        status: TaskStatus.CANCELED
      }
    );

    return prepareSuccessResponse(StatusCodes.OK, req, res, "scheduling.Deleted_successfully");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

/** Convert HH:mm to minutes from midnight. */
function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Expand a shift into one or two minute ranges (overnight shifts become two segments).
 * e.g. 09:00–17:00 → [[540, 1020]]; 22:00–06:00 → [[1320, 1440], [0, 360]]
 */
function shiftTimeRanges(startTime: string, endTime: string): Array<[number, number]> {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start === end) return [[0, 24 * 60]];
  if (start < end) return [[start, end]];
  return [
    [start, 24 * 60],
    [0, end],
  ];
}

function shiftTimesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const rangesA = shiftTimeRanges(aStart, aEnd);
  const rangesB = shiftTimeRanges(bStart, bEnd);
  for (const [a0, a1] of rangesA) {
    for (const [b0, b1] of rangesB) {
      if (a0 < b1 && a1 > b0) return true;
    }
  }
  return false;
}

// Conflict when same assignee has another active schedule on overlapping days
// AND the shift clock times overlap (same day + non-overlapping times is allowed).
async function checkGuardShiftConflict({
  assigneeId,
  shiftId,
  fromDate,
  toDate,
  schedulingId,
}: CheckConflictOptions): Promise<boolean> {
  if (!shiftId) return false;

  const newShift = await Shifting.findById(shiftId).select("startTime endTime").lean();
  if (!newShift?.startTime || !newShift?.endTime) return false;

  const existingSchedulings = await Scheduling.find({
    assigneeId,
    isDeleted: 0,
    isCancel: 1,
    _id: { $ne: schedulingId },
    fromDate: { $lte: toDate },
    toDate: { $gte: fromDate },
  }).populate<{ shiftId: PopulatedShift | null }>("shiftId", "startTime endTime");

  for (const scheduling of existingSchedulings) {
    const existingShift = scheduling.shiftId;
    if (!existingShift?.startTime || !existingShift?.endTime) continue;
    if (
      shiftTimesOverlap(
        newShift.startTime,
        newShift.endTime,
        existingShift.startTime,
        existingShift.endTime
      )
    ) {
      return true;
    }
  }
  return false;
}

// Validate body data
async function validateSchedulingData(
  companyId: string,
  data: {
    shiftId?: string;
    assigneeId?: string;
    siteManagementId?: string;
    fromDate?: Date;
    assigneeUserType?: number;
  }
) {
  const { shiftId, assigneeId, siteManagementId, fromDate } = data;
  const assigneeUserType = normalizeAssigneeUserType(data.assigneeUserType);

  if (siteManagementId) {
    const site = await findActiveUserByCompany(siteManagementId, companyId, UserType.SITE_MANAGEMENT);
    if (!site) throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
  }

  if (assigneeId) {
    if (assigneeUserType === UserType.SITE_SUPERVISOR) {
      const supervisor = await findActiveUserByCompany(
        assigneeId,
        companyId,
        UserType.SITE_SUPERVISOR
      );
      if (!supervisor) throwError("siteSupervisor.Site_supervisor_not_found", StatusCodes.NOT_FOUND);

      const profile = await SiteSupervisor.findOne({
        user: new Types.ObjectId(assigneeId),
        companyId: new Types.ObjectId(companyId),
      })
        .select("joinDate")
        .lean();

      // Site need not be pre-assigned; it is added to siteManagementIds when the schedule starts

      if (profile?.joinDate && fromDate) {
        const joinDate = new Date(profile.joinDate);
        const schedulingDate = new Date(fromDate);
        if (!isNaN(joinDate.getTime()) && schedulingDate < joinDate) {
          throwError("scheduling.Cannot_schedule_before_join_date", StatusCodes.BAD_REQUEST);
        }
      }
    } else {
      const guard = await findActiveUserByCompany(assigneeId, companyId, UserType.GUARD);
      if (!guard) throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

      const guardDetails = await Guard.findOne({ user: assigneeId }).select("joinDate").lean();
      if (guardDetails && fromDate && guardDetails.joinDate) {
        const joinDate = new Date(guardDetails.joinDate);
        const schedulingDate = new Date(fromDate);

        if (!isNaN(joinDate.getTime()) && schedulingDate < joinDate) {
          throwError("scheduling.Cannot_schedule_before_join_date", StatusCodes.BAD_REQUEST);
        }
      }
    }
  }

  if (shiftId) {
    const shift = await findShiftByCompany(shiftId, companyId);
    if (!shift) throwError("shifting.Shift_not_found", StatusCodes.NOT_FOUND);
  }
}

async function validateInstructions(instructions: string[], siteId: string | mongoose.ObjectId) {
  // Validate instructions if provided
  if (instructions && Array.isArray(instructions)) {
    // Validate each instruction belongs to the site
    const siteInstructions = await Instruction.find({
      _id: { $in: instructions },
      site: siteId,
      isDeleted: 0,
    });

    if (siteInstructions.length !== instructions.length) {
      return throwError("instruction.Invalid_instructions", StatusCodes.BAD_REQUEST);
    }
  }
}

async function getRunningScheduleDetails(req: Request, res: Response) {
  try {
    const userId = req.user._id;
    const companyId: any = await getCompanyId(req);
    const opened = await findScheduleTheGuardOpens({
      companyId,
      guardId: String(userId),
    });

    if (!opened) {
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "scheduling.No_running_schedule",
        null
      );
    }

    const pipeline: any[] = [
      {
        $match: {
          _id: new Types.ObjectId(opened.schedulingId),
          assigneeId: new Types.ObjectId(userId),
          isDeleted: 0,
          isCancel: 1,
        },
      },
      // Populate site
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                address: 1,
                allowedRadius: 1
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Populate shift
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },

      // Populate instructions
      {
        $lookup: {
          from: "instructions",
          localField: "instructions",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                title: 1,
                description: 1,
              },
            },
          ],
          as: "instructions",
        },
      },

      // Project only required fields
      {
        $project: {
          _id: 1,
          fromDate: 1,
          toDate: 1,
          site: {
            _id: "$site._id",
            name: "$site.name",
            email: "$site.email",
            mobile: "$site.mobile",
            profileImage: "$site.profileImage",
            address: "$site.address",
            allowedRadius: "$site.allowedRadius",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          instructions: {
            _id: 1,
            title: 1,
            description: 1,
          },
        },
      },
    ];

    const result = await Scheduling.aggregate(pipeline);
    const runningSchedule = result[0] || null;

    if (!runningSchedule) {
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "scheduling.No_running_schedule",
        null
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "scheduling.Running_schedule_fetched",
      runningSchedule
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

type AvailabilityAssignmentProfile = {
  user?: { toString(): string } | null;
  siteManagementId?: { toString(): string } | null;
  siteManagementIds?: Array<{ toString(): string } | null> | null;
};

/** Free means no schedule. Keep the assigned site name so the row is not read as an unassigned site. */
async function attachAssignedSitesToFreeRows(
  rows: EmployeeAvailabilityRow[],
  profiles: AvailabilityAssignmentProfile[],
  siteMap: Map<string, string>,
  companyId: unknown
): Promise<EmployeeAvailabilityRow[]> {
  const assignedSiteIdsByPerson = new Map<string, string[]>();

  for (const profile of profiles) {
    if (!profile.user) continue;
    const rawIds =
      profile.siteManagementIds && profile.siteManagementIds.length > 0
        ? profile.siteManagementIds
        : profile.siteManagementId
          ? [profile.siteManagementId]
          : [];
    const siteIds = rawIds.filter((id): id is { toString(): string } => Boolean(id)).map((id) => id.toString());
    if (siteIds.length > 0) {
      assignedSiteIdsByPerson.set(profile.user.toString(), siteIds);
    }
  }

  const missingIds = [
    ...new Set(
      [...assignedSiteIdsByPerson.values()]
        .flat()
        .filter((id) => Types.ObjectId.isValid(id) && !siteMap.has(id))
    ),
  ];

  if (missingIds.length > 0) {
    const extraSites = await User.find({
      _id: { $in: missingIds.map((id) => new Types.ObjectId(id)) },
      companyId,
      userType: UserType.SITE_MANAGEMENT,
      isActive: 1,
      isDeleted: 0,
    })
      .select("_id name")
      .lean();

    for (const site of extraSites) {
      siteMap.set(site._id.toString(), site.name);
    }
  }

  return rows.map((row) => {
    if (row.status !== "free" || row.siteId) return row;
    const siteIds = (assignedSiteIdsByPerson.get(row.guardId) ?? []).filter((id) => siteMap.has(id));
    if (siteIds.length === 0) return row;

    return {
      ...row,
      siteId: siteIds.length === 1 ? siteIds[0] : "",
      siteName: siteIds.map((id) => siteMap.get(id)).filter(Boolean).join(", "),
    };
  });
}

// Get Employee Availability
async function getEmployeeAvailability(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const search = (req.query.search as string)?.trim();
    const daysLeftParam = (req.query.daysLeft as string)?.trim();
    // const exactDaysLeftParam = (req.query.exactDaysLeft as string)?.trim();
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);

    // const parsedExactDaysLeft = exactDaysLeftParam
    //   ? parseInt(exactDaysLeftParam, 10)
    //   : NaN;
    // const hasExactDaysLeft = 
    //   exactDaysLeftParam !== undefined &&
    //   exactDaysLeftParam !== "" &&
    //   !isNaN(parsedExactDaysLeft);

    // daysLeft and exactDaysLeft both filter expiring/gap rows by days remaining (<= N).
    // exactDaysLeft is kept for portal compatibility; exact-day matching is applied client-side.
    // const effectiveDaysLeftFilter = daysLeftParam
    //   ? daysLeftParam
    //   : hasExactDaysLeft
    //     ? String(parsedExactDaysLeft)
    //     : undefined;
    // const useExactDaysMatch = hasExactDaysLeft;

    const exactMatchParam = (req.query.exactMatch as string)?.trim();
    const effectiveDaysLeftFilter = daysLeftParam || undefined;
    const useExactDaysMatch = exactMatchParam === "true";
    const assigneeUserTypeRaw = parseInt(String(req.query.assigneeUserType ?? ""), 10);
    const subjectUserType =
      assigneeUserTypeRaw === UserType.SITE_SUPERVISOR
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;

    const guards = await User.find({
      companyId,
      userType: subjectUserType,
      isActive: 1,
      isDeleted: 0,
    })
      .select("_id name")
      .lean();

    const guardUserIds = guards.map((guard) => guard._id);
    const todayStart = moment.tz(companyTimezone).startOf("day").toDate();
    const profileSelect = "user weekOffDays siteManagementId siteManagementIds";
    const profileQuery =
      subjectUserType === UserType.SITE_SUPERVISOR
        ? SiteSupervisor.find({ user: { $in: guardUserIds } }).select(profileSelect).lean()
        : Guard.find({ user: { $in: guardUserIds } }).select(profileSelect).lean();

    const [schedules, guardProfiles, approvedLeaves] = await Promise.all([
      Scheduling.find({
        assigneeId: { $in: guardUserIds },
        companyId,
        isDeleted: 0,
        isCancel: 1,
        toDate: { $gte: todayStart },
      })
        .select("assigneeId siteManagementId fromDate toDate")
        .lean(),
      profileQuery,
      Leave.find({
        userId: { $in: guardUserIds },
        status: LeaveStatus.APPROVED,
        isDeleted: 0,
        "leaveDate.date": { $gte: todayStart },
      })
        .select("userId status leaveDate")
        .lean(),
    ]);

    const weekOffDaysByGuard = new Map<string, number[]>(
      guardProfiles.map((profile) => [
        profile.user.toString(),
        Array.isArray(profile.weekOffDays)
          ? profile.weekOffDays.filter(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6
          )
          : [],
      ])
    );

    const leavesByGuard = new Map<string, typeof approvedLeaves>();
    for (const leave of approvedLeaves) {
      if (!Array.isArray(leave.leaveDate) || leave.leaveDate.length === 0) {
        continue;
      }

      if (!leave.userId) continue;
      const guardId = leave.userId.toString();
      const existing = leavesByGuard.get(guardId) ?? [];
      existing.push(leave);
      leavesByGuard.set(guardId, existing);
    }

    const usableSchedules = schedules.filter(
      (schedule) => schedule.assigneeId && schedule.siteManagementId
    );
    const siteIds = [
      ...new Set(usableSchedules.map((schedule) => schedule.siteManagementId.toString())),
    ].map((id) => new Types.ObjectId(id));

    const sites =
      siteIds.length > 0
        ? await User.find({
          _id: { $in: siteIds },
          isDeleted: 0,
        })
          .select("_id name")
          .lean()
        : [];

    const siteMap = new Map(sites.map((site) => [site._id.toString(), site.name]));

    let rows = buildEmployeeAvailabilityRows(
      guards,
      usableSchedules,
      siteMap,
      companyTimezone,
      leavesByGuard,
      weekOffDaysByGuard
    );
    rows = await attachAssignedSitesToFreeRows(
      rows,
      guardProfiles as AvailabilityAssignmentProfile[],
      siteMap,
      companyId
    );
    rows = filterEmployeeAvailabilityRows(
      rows,
      search,
      effectiveDaysLeftFilter,
      useExactDaysMatch
    );

    if (effectiveDaysLeftFilter === "free") {
      rows = rows.filter((row) => row.status === "free");
    } else if (effectiveDaysLeftFilter) {
      rows = rows.filter((row) => {
        const windowDays = row.windowDaysLeft ?? row.daysLeft;
        return (
          (row.status === "expiring" || row.status === "gap" || row.status === "upcoming") &&
          windowDays !== null &&
          windowDays >= 1 &&
          windowDays <= 7
        );
      });
      rows = sortEmployeeAvailabilityRowsByDaysLeft(rows);
    } else {
      rows = rows.filter(
        (g) =>
          g.status === "free" ||
          g.status === "expiring" ||
          g.status === "gap" ||
          g.status === "upcoming" ||
          (g.daysLeft !== null && g.daysLeft >= 1 && g.daysLeft <= 7)
      );
    }

    const total = rows.length;
    const hasPagination = !isNaN(page) && !isNaN(limit) && page > 0 && limit > 0;
    const data = hasPagination ? rows.slice((page - 1) * limit, page * limit) : rows;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: hasPagination ? page : 1,
      limit: hasPagination ? limit : total,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

/**
 * Change schedule for a mid-range period across one or more guards.
 * Derives site from overlapping schedule; find-or-creates shift by times
 * (uses shiftName theme when provided instead of Custom); auto-splits ranges.
 */
async function changePeriodScheduling(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const { _id: assignedBy, userType } = req.user as UserPayload;
    const {
      assigneeIds: bodyAssigneeIds,
      fromDate,
      toDate,
      startTime,
      endTime,
      shiftName: bodyShiftName,
      instructions,
      schedulingId: bodySchedulingId,
      siteId: bodySiteId,
      siteManagementId: bodySiteManagementId,
      assigneeUserType: bodyAssigneeUserType,
    } = req.body as {
      assigneeIds?: string[];
      fromDate: string;
      toDate: string;
      startTime: string;
      endTime: string;
      shiftName?: string;
      instructions?: string[];
      schedulingId?: string;
      siteId?: string;
      siteManagementId?: string;
      assigneeUserType?: number;
    };
    const preferredShiftName = String(bodyShiftName || "").trim();
    const assigneeIds = bodyAssigneeIds || [];
    const requestedMidSiteId = (bodySiteManagementId || bodySiteId || "").trim();
    const requestedSchedulingId = (bodySchedulingId || "").trim();
    const requestedAssigneeUserType =
      bodyAssigneeUserType !== undefined && bodyAssigneeUserType !== null
        ? normalizeAssigneeUserType(bodyAssigneeUserType)
        : undefined;
    const normalizeHm = (time: string): string | null => {
      const match = String(time || "")
        .trim()
        .match(/^(\d{1,2}):(\d{2})/);
      if (!match) return null;
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) return null;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    };

    if (requestedMidSiteId) {
      const site = await findActiveUserByCompany(
        requestedMidSiteId,
        companyId,
        UserType.SITE_MANAGEMENT
      );
      if (!site) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
    }

    const utcPeriodFrom = toUtcStartOfLocalDay(fromDate, companyTimezone);
    const utcPeriodTo = toUtcEndOfLocalDay(toDate, companyTimezone);
    if (utcPeriodFrom > utcPeriodTo) {
      return throwError("scheduling.FromDate_must_be_less_than_ToDate", StatusCodes.BAD_REQUEST);
    }

    const todayLocal = moment.tz(companyTimezone).startOf("day");
    const periodFromLocal = moment.tz(fromDate, companyTimezone).startOf("day");
    const periodToLocal = moment.tz(toDate, companyTimezone).startOf("day");
    if (periodFromLocal.isBefore(todayLocal, "day")) {
      return throwError("scheduling.Cannot_change_past_period", StatusCodes.BAD_REQUEST);
    }

    // Overnight shifts (e.g. 21:00 → 07:00) are allowed; only identical times are invalid.
    const normalizeCompareHm = (time: string) => {
      const match = String(time || "")
        .trim()
        .match(/^(\d{1,2}):(\d{2})/);
      if (!match) return "";
      return `${String(Number(match[1])).padStart(2, "0")}:${match[2]}`;
    };
    if (normalizeCompareHm(startTime) === normalizeCompareHm(endTime)) {
      return throwError("validation.start_time_and_end_time_cannot_be_same", StatusCodes.BAD_REQUEST);
    }

    // Today within period: block if the selected new start time is already in the past
    if (periodFromLocal.isSameOrBefore(todayLocal, "day") && periodToLocal.isSameOrAfter(todayLocal, "day")) {
      const newStartHm = normalizeHm(startTime);
      if (newStartHm) {
        const newStartDateTime = moment.tz(
          `${todayLocal.format("YYYY-MM-DD")} ${newStartHm}`,
          "YYYY-MM-DD HH:mm",
          companyTimezone
        );
        if (moment.tz(companyTimezone).isAfter(newStartDateTime)) {
          return throwError("scheduling.Cannot_change_to_past_time", StatusCodes.BAD_REQUEST);
        }
      }
    }

    const dayBeforePeriodEnd = toUtcEndOfLocalDay(
      periodFromLocal.clone().subtract(1, "day").format("YYYY-MM-DD"),
      companyTimezone
    );
    const dayAfterPeriodStart = toUtcStartOfLocalDay(
      periodToLocal.clone().add(1, "day").format("YYYY-MM-DD"),
      companyTimezone
    );

    const shiftCache = new Map<string, Types.ObjectId>();
    const results: { assigneeId: string; success: boolean; error?: string }[] = [];
    let successCount = 0;

    for (const assigneeId of assigneeIds) {
      try {
        let overlapping: any[] = [];
        if (requestedSchedulingId && Types.ObjectId.isValid(requestedSchedulingId)) {
          const targeted = await Scheduling.findOne({
            _id: new Types.ObjectId(requestedSchedulingId),
            companyId: new Types.ObjectId(companyId),
            assigneeId: new Types.ObjectId(assigneeId),
            isDeleted: 0,
            isCancel: 1,
            fromDate: { $lte: utcPeriodTo },
            toDate: { $gte: utcPeriodFrom },
          });
          if (targeted) overlapping = [targeted];
        } else {
          const overlapQuery: Record<string, unknown> = {
            companyId: new Types.ObjectId(companyId),
            assigneeId: new Types.ObjectId(assigneeId),
            isDeleted: 0,
            isCancel: 1,
            fromDate: { $lte: utcPeriodTo },
            toDate: { $gte: utcPeriodFrom },
          };
          if (requestedMidSiteId && Types.ObjectId.isValid(requestedMidSiteId)) {
            overlapQuery.siteManagementId = new Types.ObjectId(requestedMidSiteId);
          }
          if (requestedAssigneeUserType !== undefined) {
            overlapQuery.assigneeUserType = requestedAssigneeUserType;
          }
          overlapping = await Scheduling.find(overlapQuery);

          // Prefer schedules that fully contain the selected period
          if (overlapping.length > 1) {
            const fullContain = overlapping.filter(
              (row) =>
                moment(row.fromDate).valueOf() <= utcPeriodFrom.getTime() &&
                moment(row.toDate).valueOf() >= utcPeriodTo.getTime()
            );
            if (fullContain.length === 1) {
              overlapping = fullContain;
            } else if (fullContain.length > 1) {
              overlapping = fullContain;
            }
          }
        }

        if (!overlapping.length) {
          results.push({ assigneeId, success: false, error: "scheduling.No_schedule_to_change" });
          continue;
        }

        if (overlapping.length > 1) {
          results.push({
            assigneeId,
            success: false,
            error: "scheduling.Multiple_schedules_overlap_period",
          });
          continue;
        }

        const original = overlapping[0];
        const rowAssigneeUserType = normalizeAssigneeUserType(
          requestedAssigneeUserType ?? (original as any).assigneeUserType
        );

        const assigneeUser = await findActiveUserByCompany(
          assigneeId,
          companyId,
          rowAssigneeUserType
        );
        if (!assigneeUser) {
          results.push({
            assigneeId,
            success: false,
            error:
              rowAssigneeUserType === UserType.SITE_SUPERVISOR
                ? "siteSupervisor.Site_supervisor_not_found"
                : "guard.guard_not_found",
          });
          continue;
        }

        const originalFrom = original.fromDate;
        const originalTo = original.toDate;
        const scheduleStartLocal = moment(originalFrom).tz(companyTimezone).startOf("day");
        const scheduleEndLocal = moment(originalTo).tz(companyTimezone).startOf("day");
        // Fully ended schedules cannot be changed. Mid-period change is allowed when the
        // schedule already started on an earlier day but still covers today/future
        // (selected period is already validated as today-or-later above).
        if (scheduleEndLocal.isBefore(todayLocal, "day")) {
          results.push({
            assigneeId,
            success: false,
            error: "scheduling.Cannot_change_started_scheduling",
          });
          continue;
        }
        // A day whose shift has already started stays unchanged.
        // A period that begins after today can still be changed through the schedule end date.
        if (scheduleStartLocal.isSameOrBefore(todayLocal, "day") && periodFromLocal.isSame(todayLocal, "day")) {
          const currentShift = await Shifting.findById(original.shiftId).select("startTime").lean();
          const shiftStartHm = normalizeHm((currentShift as any)?.startTime || "");
          if (shiftStartHm) {
            const shiftStartDateTime = moment.tz(
              `${todayLocal.format("YYYY-MM-DD")} ${shiftStartHm}`,
              "YYYY-MM-DD HH:mm",
              companyTimezone
            );
            if (
              shiftStartDateTime.isValid() &&
              moment.tz(companyTimezone).isSameOrAfter(shiftStartDateTime)
            ) {
              results.push({
                assigneeId,
                success: false,
                error: "scheduling.Cannot_change_started_scheduling",
              });
              continue;
            }
          }
        }

        const originalSiteId = String(original.siteManagementId);
        // Mid period can move to another site; left/right pieces keep original site
        const midSiteId = requestedMidSiteId || originalSiteId;
        const siteChanged = midSiteId !== originalSiteId;
        const originalShiftId = new Types.ObjectId(String(original.shiftId));
        const originalInstructions = Array.isArray(original.instructions)
          ? original.instructions.map((id: any) => String(id))
          : [];

        // Same site + same start/end as current schedule shift → no real change; block split/duplicate
        const currentShiftTimes = await Shifting.findById(original.shiftId)
          .select("startTime endTime")
          .lean();
        const currentStartHm = normalizeHm((currentShiftTimes as any)?.startTime || "");
        const currentEndHm = normalizeHm((currentShiftTimes as any)?.endTime || "");
        const requestedStartHm = normalizeHm(startTime);
        const requestedEndHm = normalizeHm(endTime);
        if (
          !siteChanged &&
          currentStartHm &&
          currentEndHm &&
          requestedStartHm &&
          requestedEndHm &&
          currentStartHm === requestedStartHm &&
          currentEndHm === requestedEndHm
        ) {
          results.push({
            assigneeId,
            success: false,
            error: "scheduling.Same_shift_already_exists_for_period",
          });
          continue;
        }

        // Site Supervisor: any site allowed; auto-added to siteManagementIds when period starts

        // Instructions are site-scoped — do not carry them to a different site
        const midInstructions =
          instructions && Array.isArray(instructions) && instructions.length > 0
            ? instructions
            : siteChanged
              ? []
              : originalInstructions;

        if (midInstructions.length) {
          await validateInstructions(midInstructions, midSiteId);
        }

        const cacheKey = `${midSiteId}|${startTime}|${endTime}|${preferredShiftName}`;
        let newShiftId = shiftCache.get(cacheKey);
        if (!newShiftId) {
          newShiftId = await resolveShiftForTimes({
            companyId,
            siteManagementId: midSiteId,
            createdBy: assignedBy,
            startTime,
            endTime,
            preferredShiftName: preferredShiftName || undefined,
          });
          shiftCache.set(cacheKey, newShiftId);
        }

        const origFromLocal = moment(originalFrom).tz(companyTimezone).startOf("day");
        const origToLocal = moment(originalTo).tz(companyTimezone).startOf("day");
        const hasLeft = origFromLocal.isBefore(periodFromLocal, "day");
        const hasRight = origToLocal.isAfter(periodToLocal, "day");

        let midScheduleId: string;

        if (!hasLeft && !hasRight) {
          // Exact coverage: replace shift/site on the same row
          (original as any).shiftId = newShiftId;
          (original as any).siteManagementId = midSiteId;
          (original as any).assigneeUserType = rowAssigneeUserType;
          if (siteChanged || midInstructions.length) {
            original.instructions = midInstructions as any;
          }
          await original.save();
          midScheduleId = String(original._id);
        } else if (hasLeft && hasRight) {
          original.toDate = dayBeforePeriodEnd;
          await original.save();

          await Scheduling.create({
            companyId,
            shiftId: originalShiftId,
            assigneeId,
            assigneeUserType: rowAssigneeUserType,
            siteManagementId: originalSiteId,
            assignedBy,
            fromDate: dayAfterPeriodStart,
            toDate: originalTo,
            instructions: originalInstructions,
          });

          const midRow = await Scheduling.create({
            companyId,
            shiftId: newShiftId,
            assigneeId,
            assigneeUserType: rowAssigneeUserType,
            siteManagementId: midSiteId,
            assignedBy,
            fromDate: utcPeriodFrom,
            toDate: utcPeriodTo,
            instructions: midInstructions,
          });
          midScheduleId = String(midRow._id);
        } else if (hasLeft) {
          original.toDate = dayBeforePeriodEnd;
          await original.save();

          const midRow = await Scheduling.create({
            companyId,
            shiftId: newShiftId,
            assigneeId,
            assigneeUserType: rowAssigneeUserType,
            siteManagementId: midSiteId,
            assignedBy,
            fromDate: utcPeriodFrom,
            toDate: utcPeriodTo,
            instructions: midInstructions,
          });
          midScheduleId = String(midRow._id);
        } else {
          // Period starts at schedule start; shrink original into middle, add right
          original.toDate = utcPeriodTo;
          (original as any).shiftId = newShiftId;
          (original as any).siteManagementId = midSiteId;
          (original as any).assigneeUserType = rowAssigneeUserType;
          if (siteChanged || midInstructions.length) {
            original.instructions = midInstructions as any;
          }
          await original.save();
          midScheduleId = String(original._id);

          await Scheduling.create({
            companyId,
            shiftId: originalShiftId,
            assigneeId,
            assigneeUserType: rowAssigneeUserType,
            siteManagementId: originalSiteId,
            assignedBy,
            fromDate: dayAfterPeriodStart,
            toDate: originalTo,
            instructions: originalInstructions,
          });
        }

        if (periodFromLocal.isSame(todayLocal, "day")) {
          if (isGuardAssignee(rowAssigneeUserType)) {
            await syncGuardSiteAndStopChats(assigneeId, midSiteId);
          } else if (rowAssigneeUserType === UserType.SITE_SUPERVISOR) {
            await ensureSiteSupervisorAssignedToScheduleSite(assigneeId, companyId, midSiteId);
          }
        }
        if (isAttendanceAssignee(rowAssigneeUserType)) {
          await updateDailyAttendanceForSchedule(
            companyId,
            assigneeId,
            midScheduleId,
            utcPeriodFrom,
            utcPeriodTo
          );
        }

        await sendSchedulingNotification({
          senderId: assignedBy.toString(),
          recipientId: assigneeId,
          senderType: userType,
          recipientType: rowAssigneeUserType,
          scheduling: { _id: midScheduleId } as any,
        });

        results.push({ assigneeId, success: true });
        successCount += 1;
      } catch (guardError: any) {
        results.push({
          assigneeId,
          success: false,
          error: guardError?.message || "error.internal_server_error",
        });
      }
    }

    if (successCount === 0) {
      const firstError = results.find((r) => r.error)?.error || "scheduling.Period_change_failed";
      return throwError(firstError, StatusCodes.BAD_REQUEST);
    }

    const messageKey =
      successCount === assigneeIds.length
        ? "scheduling.Period_changed"
        : "scheduling.Period_partial";

    return prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, {
      successCount,
      total: assigneeIds.length,
      results,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  createScheduling,
  getAllScheduling,
  getSchedules,
  updateScheduling,
  cancelScheduling,
  deleteScheduling,
  getRunningScheduleDetails,
  getEmployeeAvailability,
  changePeriodScheduling,
};
