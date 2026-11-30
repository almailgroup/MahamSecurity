import { Request, Response } from "express";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { User } from "../../models/userModel";
import { UserType, DailyAttendanceStatus, LeaveStatus, SupportTicketStatus } from "../../utils/enum";
import { Visitor } from "../../models/visitorModel";
import { SupportTicket } from "../../models/supportTicketModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { Attendance } from "../../models/attendanceModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Leave } from "../../models/leaveModel";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import moment from "moment-timezone";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import mongoose from "mongoose";
import { buildDashboardAttendanceSummary } from "../../services/dashboardAttendanceSummaryService";

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user;
    const companyId = await getCompanyId(req);

    const todayStart = moment().startOf("day").toDate();
    const todayEnd = moment().endOf("day").toDate();

    // ---------- Helpers ----------
    const countByUserType = (type: number, extraFilter: any = {}) =>
      User.countDocuments({ userType: type, isDeleted: 0, ...extraFilter });

    const countTodayByUserType = (type: number, extraFilter: any = {}) =>
      User.countDocuments({
        userType: type,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
        ...extraFilter,
      });

    // Guards/sites count with company validation
    const countWithCompanyCheck = async (userType: number, extraMatch: any = {}, today = false) => {
      const pipeline: any[] = [
        {
          $match: {
            userType,
            isDeleted: 0,
            ...extraMatch,
            ...(today ? { createdAt: { $gte: todayStart, $lte: todayEnd } } : {}),
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "companyId",
            foreignField: "_id",
            as: "company",
          },
        },
        { $unwind: "$company" },
        {
          $match: {
            "company.isDeleted": 0,
            "company.isActive": 1,
          },
        },
        { $count: "count" },
      ];

      const result = await User.aggregate(pipeline);
      return result.length > 0 ? result[0].count : 0;
    };

    let dashboardData: any = {};

    // ---------- Admin / Sub-Admin ----------
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      const [
        totalCompanies,
        todayCompanies,
        totalSiteManagement,
        todaySiteManagement,
        totalSiteSupervisors,
        todaySiteSupervisors,
        totalGuards,
        todayGuards,
        activeGuards,
        pendingCompanySupportTickets,
      ] = await Promise.all([
        countByUserType(UserType.COMPANY),
        countTodayByUserType(UserType.COMPANY),
        countWithCompanyCheck(UserType.SITE_MANAGEMENT),
        countWithCompanyCheck(UserType.SITE_MANAGEMENT, {}, true),
        countWithCompanyCheck(UserType.SITE_SUPERVISOR),
        countWithCompanyCheck(UserType.SITE_SUPERVISOR, {}, true),
        countWithCompanyCheck(UserType.GUARD),
        countWithCompanyCheck(UserType.GUARD, {}, true),
        countWithCompanyCheck(UserType.GUARD, { isActive: 1 }),
        SupportTicket.countDocuments({
          isDeleted: 0,
          status: SupportTicketStatus.OPEN,
          userType: { $in: [UserType.COMPANY, UserType.COMPANY_ROLE] },
        }),
      ]);

      dashboardData = {
        company: { totalCompanies, todayCompanies },
        sites: {
          totalSites: totalSiteManagement,
          todaySites: todaySiteManagement,
          totalSiteManagement,
          todaySiteManagement,
          totalSiteSupervisors,
          todaySiteSupervisors,
        },
        guard: { totalGuards, todayGuards, activeGuards },
        supportTicket: { pendingCompanySupportTickets },
      };
    }

    // ---------- Company / Supervisor ----------
    else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      const [
        totalSiteManagement,
        todaySiteManagement,
        totalSiteSupervisors,
        todaySiteSupervisors,
        totalGuards,
        todayGuards,
        activeGuards,
      ] = await Promise.all([
        countWithCompanyCheck(UserType.SITE_MANAGEMENT, { companyId }),
        countWithCompanyCheck(UserType.SITE_MANAGEMENT, { companyId }, true),
        countWithCompanyCheck(UserType.SITE_SUPERVISOR, { companyId }),
        countWithCompanyCheck(UserType.SITE_SUPERVISOR, { companyId }, true),
        countWithCompanyCheck(UserType.GUARD, { companyId }),
        countWithCompanyCheck(UserType.GUARD, { companyId }, true),
        countWithCompanyCheck(UserType.GUARD, { companyId, isActive: 1 }),
      ]);

      dashboardData = {
        sites: {
          totalSites: totalSiteManagement,
          todaySites: todaySiteManagement,
          totalSiteManagement,
          todaySiteManagement,
          totalSiteSupervisors,
          todaySiteSupervisors,
        },
        guard: { totalGuards, todayGuards, activeGuards },
      };
    }

    // ---------- Site ----------
    else if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
      // Same employee scope as site employee list: primary site assignment + any schedule
      let siteScopeIds: mongoose.Types.ObjectId[] = [];
      if (userType === UserType.SITE_MANAGEMENT) {
        siteScopeIds = [new mongoose.Types.ObjectId(String(_id))];
      } else {
        siteScopeIds = await getSiteSupervisorAssignedSiteIds(_id, companyId);
      }

      const [assignedGuards, siteSchedules, activeSchedules] = siteScopeIds.length
        ? await Promise.all([
            Guard.find({ siteManagementId: { $in: siteScopeIds } }).select("user").lean(),
            Scheduling.find({
              siteManagementId: { $in: siteScopeIds },
              isDeleted: 0,
            })
              .select("assigneeId")
              .lean(),
            Scheduling.find({
              siteManagementId: { $in: siteScopeIds },
              isDeleted: 0,
              isCancel: 1,
            }).lean(),
          ])
        : [[], [], []];

      const guardIds = [
        ...new Set(
          [
            ...assignedGuards.map((guard) => guard.user).filter(Boolean),
            ...siteSchedules.map((schedule) => schedule.assigneeId).filter(Boolean),
          ].map((id) => String(id))
        ),
      ].map((id) => new mongoose.Types.ObjectId(id));

      const visitorSiteFilter =
        siteScopeIds.length === 1 ? siteScopeIds[0] : { $in: siteScopeIds };

      const [totalGuards, todayGuards, activeGuards, totalVisitors, todayVisitors] = await Promise.all([
        User.countDocuments({ _id: { $in: guardIds }, userType: UserType.GUARD, isDeleted: 0 }),
        User.countDocuments({
          _id: { $in: guardIds },
          userType: UserType.GUARD,
          isDeleted: 0,
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }),
        User.countDocuments({
          _id: { $in: guardIds },
          userType: UserType.GUARD,
          isDeleted: 0,
          isActive: 1,
        }),
        Visitor.countDocuments({ site: visitorSiteFilter, isDeleted: 0 }),
        Visitor.countDocuments({
          site: visitorSiteFilter,
          isDeleted: 0,
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }),
      ]);

      // Tasks (still based on active / non-cancelled schedules)
      const guardDateConditions = activeSchedules
        .filter((s) => s.assigneeId && s.fromDate && s.toDate)
        .map((s) => ({
          guardId: s.assigneeId,
          startDate: { $gte: moment(s.fromDate).startOf("day").utc().toDate() },
          endDate: { $lte: moment(s.toDate).endOf("day").utc().toDate() },
        }));

      let [totalTasks, todayTasks] = [0, 0];
      if (guardDateConditions.length > 0) {
        [totalTasks, todayTasks] = await Promise.all([
          ScheduledTask.countDocuments({ isDeleted: 0, $or: guardDateConditions }),
          ScheduledTask.countDocuments({
            isDeleted: 0,
            $or: guardDateConditions,
            startDate: { $lte: todayEnd },
            endDate: { $gte: todayStart },
          }),
        ]);
      }

      dashboardData = {
        guard: { totalGuards, todayGuards, activeGuards },
        visitor: { totalVisitors, todayVisitors },
        task: { totalTasks, todayTasks },
      };
    }

    // ---------- Fallback ----------
    else {
      dashboardData = {};
    }

    // Success message map
    const messages: Record<number, string> = {
      [UserType.ADMIN]: "dashboard.Data_fetched_successfully",
      [UserType.SUB_ADMIN]: "dashboard.Data_fetched_successfully",
      [UserType.COMPANY]: "dashboard.COMPANY_Data_fetched_successfully",
      [UserType.COMPANY_ROLE]: "dashboard.COMPANY_Data_fetched_successfully",
      [UserType.SITE_MANAGEMENT]: "dashboard.SITE_Data_fetched_successfully",
      [UserType.SITE_SUPERVISOR]: "dashboard.SITE_Data_fetched_successfully",
    };

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      messages[userType] || "dashboard.Dashboard_Data_fetched_successfully",
      dashboardData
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

/**
 * GET /dashboard/attendance-counts
 *
 * Uses DailyAttendance as the source of truth. Weekoff (CMP_NOT_AVAILABLE=5)
 * and Holiday (HOLIDAY=4) guards are excluded from all counts.
 *
 *   - onTime:  PRESENT + checkIn <= shift startTime
 *   - late:    PRESENT + checkIn > shift startTime
 *   - notIn:   SCHEDULED(6) or ABSENT(2) in DailyAttendance AND shift has started
 *   - onLeave: LEAVE(3) in DailyAttendance
 */
export const getAttendanceCounts = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user;
    const companyId = await getCompanyId(req);

    const tz = await getCompanyAttendanceTimezone(companyId.toString());
    const zone = resolveAttendanceZone(tz);
    const nowUtc = moment.utc();
    const nowInZone = moment.tz(nowUtc.valueOf(), zone);
    const startOfDay = nowInZone.clone().startOf("day").toDate();
    const endOfDay = nowInZone.clone().endOf("day").toDate();

    // Get today's schedules for this company/site
    const schedulingQuery: any = {
      companyId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    };
    if (userType === UserType.SITE_SUPERVISOR) schedulingQuery.siteManagementId = _id;

    const schedules = await Scheduling.find(schedulingQuery)
      .select("assigneeId shiftId")
      .lean();

    // Build guardId → shiftId map (one entry per guard, first schedule wins)
    const guardShiftMap: Record<string, string> = {};
    for (const s of schedules) {
      const gid = s.assigneeId?.toString();
      const sid = (s as any).shiftId?.toString();
      if (gid && sid && !guardShiftMap[gid]) guardShiftMap[gid] = sid;
    }
    const scheduledGuardIds = Object.keys(guardShiftMap);

    // Fetch shift startTimes
    const shiftIds = [...new Set(Object.values(guardShiftMap))];
    const shifts = await Shifting.find({ _id: { $in: shiftIds } }).select("_id startTime").lean();
    const shiftStartMap: Record<string, string> = {};
    shifts.forEach((sh: any) => { shiftStartMap[sh._id.toString()] = sh.startTime; });

    // ── DailyAttendance: source of truth for status ───────────────────────
    const dailyAttendanceQuery: any = {
      companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    };
    if (userType === UserType.SITE_SUPERVISOR) {
      dailyAttendanceQuery.assigneeId = {
        $in: scheduledGuardIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }
    const dailyRecords = await DailyAttendance.find(dailyAttendanceQuery).select("assigneeId status").lean();

    const dailyStatusMap: Record<string, number> = {};
    dailyRecords.forEach((d: any) => {
      dailyStatusMap[d.assigneeId.toString()] = d.status;
    });

    // Include guards that have DailyAttendance today even if they don't have schedule
    const dailyGuardIds = Object.keys(dailyStatusMap);
    const allCandidateGuardIds = [...new Set([...scheduledGuardIds, ...dailyGuardIds])];

    // Count only existing non-deleted guard users (legacy endpoint; summary API splits SS)
    const existingGuards = await User.find({
      _id: { $in: allCandidateGuardIds.map((id) => new mongoose.Types.ObjectId(id)) },
      userType: UserType.GUARD,
      isDeleted: 0,
    }).select("_id").lean();
    const guardIds = existingGuards.map((g: any) => g._id.toString());

    if (guardIds.length === 0) {
      return prepareSuccessResponse(StatusCodes.OK, req, res,
        "dashboard.COMPANY_Data_fetched_successfully",
        { onTime: 0, notIn: 0, late: 0, onLeave: 0 });
    }

    // Keep maps only for valid existing guards
    Object.keys(dailyStatusMap).forEach((gid) => {
      if (!guardIds.includes(gid)) delete dailyStatusMap[gid];
    });

    // Guards with no DailyAttendance record yet → treat as SCHEDULED
    for (const gid of guardIds) {
      if (dailyStatusMap[gid] === undefined) {
        dailyStatusMap[gid] = DailyAttendanceStatus.SCHEDULED;
      }
    }

    // If all guards are on weekoff/holiday today, return zero counts
    const allWeekoffOrHoliday = guardIds.every((gid) =>
      dailyStatusMap[gid] === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
      dailyStatusMap[gid] === DailyAttendanceStatus.HOLIDAY
    );
    if (allWeekoffOrHoliday) {
      return prepareSuccessResponse(StatusCodes.OK, req, res,
        "dashboard.COMPANY_Data_fetched_successfully",
        { onTime: 0, notIn: 0, late: 0, onLeave: 0 });
    }

    // ── Fetch check-ins only for PRESENT guards ───────────────────────────
    const presentGuardIds = guardIds.filter(
      (gid) => dailyStatusMap[gid] === DailyAttendanceStatus.PRESENT
    );
    const todayAttendances = await Attendance.find({
      userId: { $in: presentGuardIds },
      checkIn: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    }).select("userId checkIn").lean();

    const guardCheckInMap: Record<string, Date> = {};
    todayAttendances.forEach((a: any) => {
      const gid = a.userId.toString();
      if (!guardCheckInMap[gid] || a.checkIn < guardCheckInMap[gid]) {
        guardCheckInMap[gid] = a.checkIn;
      }
    });

    // ── Leave count from Leave table (approved leaves for today) ──────────
    const leaveRows = await Leave.aggregate([
      {
        $match: {
          userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
          status: LeaveStatus.APPROVED,
          isDeleted: 0,
        },
      },
      { $unwind: "$leaveDate" },
      {
        $match: {
          "leaveDate.date": { $gte: startOfDay, $lte: endOfDay },
        },
      },
      { $group: { _id: "$userId" } },
    ]);
    const onLeaveGuardIds = leaveRows.map((row: any) => row._id.toString());

    // ── Count buckets ─────────────────────────────────────────────────────
    let onTime = 0, late = 0, notIn = 0;
    const onLeave = leaveRows.length;
    const onTimeGuardIds: string[] = [];
    const lateGuardIds: string[] = [];
    const notInGuardIds: string[] = [];

    for (const guardId of guardIds) {
      const status = dailyStatusMap[guardId];

      // Exclude weekoff and holiday
      if (
        status === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
        status === DailyAttendanceStatus.HOLIDAY
      ) continue;

      if (status === DailyAttendanceStatus.LEAVE) continue;

      if (status === DailyAttendanceStatus.SCHEDULED) {
        // Count as notIn only if shift has already started when schedule exists.
        // If no schedule, count from DailyAttendance status directly.
        const scheduleShiftId = guardShiftMap[guardId];
        const startTimeStr = scheduleShiftId ? shiftStartMap[scheduleShiftId] : undefined;
        if (startTimeStr) {
          const [hh, mm] = startTimeStr.split(":").map(Number);
          const shiftStartUtc = nowInZone.clone().startOf("day")
            .set({ hour: hh, minute: mm, second: 0, millisecond: 0 }).toDate();
          if (nowUtc.toDate() >= shiftStartUtc) {
            notIn++;
            notInGuardIds.push(guardId);
          }
        } else {
          notIn++;
          notInGuardIds.push(guardId);
        }
        continue;
      }

      if (status === DailyAttendanceStatus.PRESENT) {
        const checkIn = guardCheckInMap[guardId];
        const startTimeStr = shiftStartMap[guardShiftMap[guardId]];
        if (startTimeStr && checkIn) {
          const [hh, mm] = startTimeStr.split(":").map(Number);
          const shiftStartUtc = nowInZone.clone().startOf("day")
            .set({ hour: hh, minute: mm, second: 0, millisecond: 0 }).toDate();
          if (checkIn > shiftStartUtc) {
            late++;
            lateGuardIds.push(guardId);
          } else {
            onTime++;
            onTimeGuardIds.push(guardId);
          }
        } else {
          onTime++;
          onTimeGuardIds.push(guardId);
        }
      }
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res,
      "dashboard.COMPANY_Data_fetched_successfully",
      { onTime, notIn, late, onLeave });
  } catch (error: any) {
    return prepareErrorResponse(req, res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

/**
 * GET /dashboard/today-attendance-summary
 * Updated today attendance counts aligned with attendance list filters.
 */
export const getTodayAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const counts = await buildDashboardAttendanceSummary(req);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "dashboard.COMPANY_Data_fetched_successfully",
      counts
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

export const getUnassignedSiteManagements = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user;
    const search = String(req.query.search || "").trim();
    const hasPaging = req.query.page != null || req.query.limit != null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));

    const siteFilter: Record<string, unknown> = {
      companyId,
      userType: UserType.SITE_MANAGEMENT,
      isActive: 1,
      isDeleted: 0,
    };

    if (userType === UserType.SITE_MANAGEMENT) {
      siteFilter._id = userId;
    }

    if (search) {
      siteFilter.name = {
        $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    const [sites, supervisorProfiles] = await Promise.all([
      User.find(siteFilter)
        .select("_id name email")
        .sort({ name: 1 })
        .lean(),
      SiteSupervisor.find({ companyId }).select("user siteManagementIds").lean(),
    ]);

    const supervisorUserIds = supervisorProfiles
      .map((profile) => profile.user)
      .filter(Boolean);

    const activeSupervisors =
      supervisorUserIds.length > 0
        ? await User.find({
            _id: { $in: supervisorUserIds },
            companyId,
            userType: UserType.SITE_SUPERVISOR,
            isActive: 1,
            isDeleted: 0,
          })
            .select("_id")
            .lean()
        : [];

    const activeSupervisorIds = new Set(activeSupervisors.map((user) => user._id.toString()));
    const activeSiteIds = new Set(sites.map((site) => site._id.toString()));
    const assignedSiteIds = new Set<string>();

    for (const profile of supervisorProfiles) {
      if (!profile.user || !activeSupervisorIds.has(profile.user.toString())) continue;
      for (const siteId of profile.siteManagementIds ?? []) {
        const siteKey = siteId?.toString();
        if (siteKey && activeSiteIds.has(siteKey)) assignedSiteIds.add(siteKey);
      }
    }

    const allRows = sites
      .filter((site) => !assignedSiteIds.has(site._id.toString()))
      .map((site) => ({
        siteManagementId: site._id,
        siteName: site.name,
        email: site.email ?? "",
        status: "no_supervisor",
      }));

    const total = allRows.length;
    const data = hasPaging ? allRows.slice((page - 1) * limit, page * limit) : allRows;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: hasPaging ? page : 1,
      limit: hasPaging ? limit : total || 10,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

/** Active site managements with no guard schedule covering today (company timezone). */
export const getSitesWithoutAssignedGuard = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user;
    const search = String(req.query.search || "").trim();
    const hasPaging = req.query.page != null || req.query.limit != null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));

    const siteFilter: Record<string, unknown> = {
      companyId,
      userType: UserType.SITE_MANAGEMENT,
      isActive: 1,
      isDeleted: 0,
    };

    if (userType === UserType.SITE_MANAGEMENT) {
      siteFilter._id = userId;
    }

    if (search) {
      siteFilter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    const todayStartUtc = moment().tz(companyTimezone).startOf("day").utc().toDate();
    const todayEndUtc = moment().tz(companyTimezone).endOf("day").utc().toDate();

    const [sites, assignedSiteIds] = await Promise.all([
      User.find(siteFilter).select("_id name email").sort({ name: 1 }).lean(),
      Scheduling.distinct("siteManagementId", {
        companyId,
        isDeleted: 0,
        isCancel: 1,
        fromDate: { $lte: todayEndUtc },
        toDate: { $gte: todayStartUtc },
        $or: [
          { assigneeUserType: UserType.GUARD },
          { assigneeUserType: { $exists: false } },
          { assigneeUserType: null },
        ],
      }),
    ]);

    const assignedSet = new Set(
      assignedSiteIds.map((id) => String(id))
    );

    const allRows = sites
      .filter((site) => !assignedSet.has(site._id.toString()))
      .map((site) => ({
        siteManagementId: site._id,
        siteName: site.name,
        email: site.email ?? "",
        status: "no_guard",
      }));

    const total = allRows.length;
    const start = (page - 1) * limit;
    const data = hasPaging ? allRows.slice(start, start + limit) : allRows;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: hasPaging ? page : 1,
      limit: hasPaging ? limit : total || 10,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  getDashboard,
  getAttendanceCounts,
  getTodayAttendanceSummary,
  getUnassignedSiteManagements,
  getSitesWithoutAssignedGuard,
};
