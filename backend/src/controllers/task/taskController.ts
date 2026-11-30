import { Request, Response } from "express";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import { sendNotification } from "../notification/notificationController";
import mongoose from "mongoose";
import { Task } from "../../models/taskModel";
import { Document, UserDocumentType } from "../../models/documentModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import uploadHelper from "../../utils/helper/uploadHelper";
import {
  findSupervisorsByCompany,
  getCompanyAttendanceTimezone,
  getCompanyId,
  getShiftEndTimeForDay,
} from "../../utils/helper/userHelper";
import {
  getSiteSupervisorAssignedSiteIds,
  getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";
import { getCompanyGraceSettings } from "../../utils/helper/attendanceGraceHelper";
import {
  calendarDateKeyInZone,
  companyLocalDayEndContainingInstant,
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import { User } from "../../models/userModel";
import {
  NotificationType,
  UserType,
  TaskType,
  TaskStatus,
  TaskActiveStatus,
  TaskPriority,
  TaskApprovedStatus,
  ExportFormat,
  IncompleteTaskPenaltyDecision,
  TaskSkipReason,
} from "../../utils/enum";
import moment from "moment-timezone";
import {
  buildTaskDetailExportLabels,
  buildTaskSummaryExportLabels,
  formatTaskExportDate,
  formatTaskExportDateTime,
  getTaskExportActiveStatusLabel,
  getTaskExportApprovalStatusLabel,
  getTaskExportAssigneeTypeLabel,
  getTaskExportPriorityLabel,
  getTaskExportStatusWithRescheduleOrigin,
  getTaskExportTypeLabel,
  localizeExportDigits,
} from "../../utils/helper/taskExportHelper";
import {
  getExportT,
  isRtlLanguage,
  resolveExportLanguage,
  exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { Scheduling } from "../../models/schedulingModel";
import { Attendance } from "../../models/attendanceModel";
import { UserPayload } from "../../utils/interface/user";
import { createScheduledTask } from "../../cronjobs/taskScheduler";
import { guardHasCheckedInOnDay } from "../../utils/helper/guardScheduledTaskNotificationHelper";
import {
  getGuardTaskDayFlags,
  hasTaskSkipReason,
  isGuardUnavailableForTaskOnDate,
} from "../../utils/helper/taskSkipReasonHelper";
import { checkUserPermission, isPermission } from "../../middlewares/userPermission";
import {
  appendTaskAttemptStatus,
  createNextTaskAttempt,
  currentAttemptHasCompletionEvidence,
  getCurrentTaskAttempt,
  type TaskAttempt,
} from "../../utils/helper/taskAttemptHelper";
import {
  attachDeadlineAtToScheduledTasks,
  computeScheduledTaskDeadlineAt,
  isOpenTaskStatus,
  isPastDeadline,
} from "../../utils/helper/taskDeadlineHelper";
import {
  attachIncompletePenaltyLockMeta,
  listIncompleteTaskPenalties,
  revokeIncompleteTaskPenaltyOnTask,
} from "../../utils/helper/incompleteTaskPenaltyHelper";
import {
  getGuardUserIdsAssignedToSite,
  getGuardUserIdsAssignedToSites,
} from "../../utils/helper/leaveListFilterHelper";

// Helper function to schedule immediate task if needed
// const scheduleImmediateTaskIfNeeded = async (task: any, isUpdate = false) => {
//   try {
//     const today = moment().startOf("day").utc();
//     const taskStartDate = moment(task.startDate).startOf("day").utc();
//     const taskEndDate = moment(task.endDate).endOf("day").utc();
//     const isSunday = moment(moment().startOf("day").utc().toDate()).day() === 5;
//     console.log("isSunday::::::::::", moment(moment().startOf("day").utc().toDate()).day());

//     // Handle WEEKLY tasks
//     if (task.type === TaskType.WEEKLY) {
//       const weekStart = moment(today).startOf("week").utc(); // Sunday
//       const weekEnd = moment(today)
//         .endOf("week")
//         .set({ hour: 18, minute: 29, second: 59, millisecond: 999 })
//         .utc();

//       const isWithinWeek =
//         taskStartDate.isSameOrAfter(weekStart, "day") &&
//         taskStartDate.isSameOrBefore(weekEnd, "day");

//       if (isWithinWeek) {
//         const effectiveStart = moment.max(taskStartDate, weekStart).set({
//           hour: 18,
//           minute: 30,
//           second: 0,
//           millisecond: 0,
//         });

//         const effectiveEnd = moment.min(taskEndDate, weekEnd).set({
//           hour: 18,
//           minute: 29,
//           second: 59,
//           millisecond: 999,
//         });
//         console.log(effectiveStart,effectiveEnd);

//         if (isUpdate) {
//           // Update scheduled task instead of creating new
//           await ScheduledTask.updateMany(
//             { taskId: task._id },
//             {
//               $set: {
//                 startTime: effectiveStart.toDate(),
//                 endTime: effectiveEnd.toDate(),
//               },
//             }
//           );
//         } else if (isSunday) {
//           // Create scheduled task only if today is Sunday
//           await createScheduledTask(task, effectiveStart.toDate(), effectiveEnd.toDate());
//         }
//       }
//     }

//     // Handle DAILY tasks for today
//     if (task.type === TaskType.DAILY && taskStartDate.isSame(today, "day")) {
//       const startTime = moment(today).set({
//         hour: 18,
//         minute: 30,
//         second: 0,
//         millisecond: 0,
//       });

//       const endTime = moment(today)
//         .add(1, "day")
//         .set({ hour: 18, minute: 29, second: 59, millisecond: 999 });

//       if (isUpdate) {
//         await ScheduledTask.updateMany(
//           { taskId: task._id },
//           {
//             $set: {
//               startTime: startTime.toDate(),
//               endTime: endTime.toDate(),
//             },
//           }
//         );
//       } else {
//         await createScheduledTask(task, startTime.toDate(), endTime.toDate());
//       }
//     }
//   } catch (error) {
//     console.error("Error scheduling immediate task:", error);
//   }
// };


const scheduleImmediateTaskIfNeeded = async (
  task: any,
  timezone: string,
  isUpdate = false
) => {
  try {
    const today = moment.tz(timezone).startOf("day");
    const taskStartDate = moment.tz(task.startDate, timezone).startOf("day");
    const taskEndDate = moment.tz(task.endDate, timezone).endOf("day");

    // Attendance-wise tasks (Employee + Site Supervisor) require an active schedule
    // covering today before generating an immediate execution.
    if (!task.scheduleId) {
      console.log(`Task ${task._id} has no scheduleId. Skipping immediate task generation.`);
      return;
    }
    const schedule = await Scheduling.findOne({
      _id: task.scheduleId,
      isCancel: 1,
      isDeleted: 0,
      fromDate: { $lte: today.toDate() },
      toDate: { $gte: today.toDate() },
    });
    if (!schedule) {
      console.log(`Schedule ${task.scheduleId} is inactive, cancelled, or deleted. Skipping immediate task generation.`);
      return;
    }

    const weekStart = moment(today).startOf("week"); // Sunday by default
    const weekEnd = moment(today)
      .endOf("week")
      .set({ hour: 18, minute: 29, second: 59, millisecond: 999 });

    if (task.type === TaskType.WEEKLY) {
      // Check if today falls within task's active date range
      const isWithinDateRange =
        taskStartDate.isSameOrBefore(today, "day") &&
        taskEndDate.isSameOrAfter(today, "day");

      // Check if today is one of the active days of the week for this weekly task
      const currentDayOfWeek = today.day(); // 0 = Sunday, 1 = Monday, etc.
      const isTodayActive =
        task.daysOfWeek &&
        task.daysOfWeek.includes(currentDayOfWeek);

      if (isWithinDateRange && isTodayActive) {
        const startTime = today.toDate();
        const endTime = today.clone().endOf("day").toDate();

        const filter: any = {
          taskId: task._id,
          startDate: { $gte: startTime, $lte: endTime },
          endDate: { $gte: startTime, $lte: endTime },
          isDeleted: 0,
        };

        if (isUpdate) {
          // Only update if it's pending or in progress
          filter.status = { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] };
          const update = {
            $set: {
              startDate: startTime,
              endDate: endTime,
              type: task?.type,
              updatedAt: new Date(),
            },
          };

          const result = await ScheduledTask.updateOne(filter, update);

          if (result.matchedCount === 0) {
            // Do not recreate if any execution already exists for this day
            // (e.g. COMPLETED / CANCELED) — otherwise editing the main task
            // creates a duplicate pending entry for the same date.
            const anyExistsForDay = await ScheduledTask.exists({
              taskId: task._id,
              startDate: { $gte: startTime, $lte: endTime },
              endDate: { $gte: startTime, $lte: endTime },
              isDeleted: 0,
            });
            if (!anyExistsForDay) {
              await createScheduledTask(task, startTime, endTime);
            }
          }
        } else {
          await createScheduledTask(task, startTime, endTime);
        }
      }
    }
    if (task.type === TaskType.DAILY) {
      // Check if today falls within task's active date range
      const isWithinDateRange =
        taskStartDate.isSameOrBefore(today, "day") &&
        taskEndDate.isSameOrAfter(today, "day");

      // Check if today is one of the active days of the week
      const currentDayOfWeek = today.day(); // 0 = Sunday, 1 = Monday, etc.
      const isTodayActive =
        !task.daysOfWeek ||
        task.daysOfWeek.length === 0 ||
        task.daysOfWeek.includes(currentDayOfWeek);

      if (isWithinDateRange && isTodayActive) {
        const startTime = today.toDate();
        const endTime = today.clone().endOf("day").toDate();

        const filter: any = {
          taskId: task._id,
          startDate: { $gte: startTime, $lte: endTime },
          endDate: { $gte: startTime, $lte: endTime },
          isDeleted: 0,
        };

        if (isUpdate) {
          // Only update if it's pending or in progress
          filter.status = { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] };
          const update = {
            $set: {
              startDate: startTime,
              endDate: endTime,
              type: task?.type,
              updatedAt: new Date(),
            },
          };

          const result = await ScheduledTask.updateOne(filter, update);

          if (result.matchedCount === 0) {
            // Do not recreate if any execution already exists for this day
            // (e.g. COMPLETED / CANCELED) — otherwise editing the main task
            // creates a duplicate pending entry for the same date.
            const anyExistsForDay = await ScheduledTask.exists({
              taskId: task._id,
              startDate: { $gte: startTime, $lte: endTime },
              endDate: { $gte: startTime, $lte: endTime },
              isDeleted: 0,
            });
            if (!anyExistsForDay) {
              await createScheduledTask(task, startTime, endTime);
            }
          }
        } else {
          await createScheduledTask(task, startTime, endTime);
        }
      }
    }

    if (task.type === TaskType.ONE_TIME) {
      const isTodayActive =
        taskStartDate.isSameOrBefore(today, "day") &&
        taskEndDate.isSameOrAfter(today, "day");

      if (isTodayActive) {
        if (isUpdate) {
          // Issue 9: Handle ONE_TIME updates properly without unconditionally creating duplicates
          const filter = { taskId: task._id, isDeleted: 0, status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] } };
          const result = await ScheduledTask.updateMany(filter, { $set: { startDate: task.startDate, endDate: task.endDate, updatedAt: new Date() } });
          if (result.matchedCount === 0) {
            const anyExists = await ScheduledTask.exists({ taskId: task._id, isDeleted: 0 });
            if (!anyExists) await createScheduledTask(task, task.startDate, task.endDate);
          }
        } else {
          const existingScheduledTask = await ScheduledTask.exists({ taskId: task._id, isDeleted: 0 });
          if (!existingScheduledTask) {
            await createScheduledTask(task, task.startDate, task.endDate);
          }
        }
      }
    }
  } catch (error) {
    console.error("Error scheduling immediate task:", error);
  }
};

const guardHasActiveSchedule = async (
  guardId: string,
  companyId: any,
  rangeStart: Date,
  rangeEnd: Date
) => {
  const schedule = await Scheduling.findOne({
    assigneeId: guardId,
    companyId,
    isDeleted: 0,
    isCancel: 1,
    fromDate: { $lte: rangeStart },
    toDate: { $gte: rangeEnd },
  });
  return !!schedule;
};

const validateGuardAvailableForTaskAssignment = async (params: {
  guardId: string;
  companyId: mongoose.Types.ObjectId;
  timezone: string;
  type: TaskType;
  rangeStart: Date;
  rangeEnd: Date;
  daysOfWeek?: number[];
}): Promise<boolean> => {
  const { guardId, companyId, timezone, type, rangeStart, rangeEnd } = params;
  const guardObjectId = new mongoose.Types.ObjectId(guardId);
  const datesToCheck: Date[] = [];

  if (type === TaskType.ONE_TIME) {
    datesToCheck.push(rangeStart);
  } else {
    // For DAILY and WEEKLY, check if start date or end date falls on weekoff, leave, or holiday
    datesToCheck.push(rangeStart);
    datesToCheck.push(rangeEnd);
  }

  // Deduplicate dates by their day representation to avoid redundant checks
  const uniqueDates: Date[] = [];
  const checkedKeys = new Set<string>();
  for (const d of datesToCheck) {
    const key = moment.tz(d, timezone).format("YYYY-MM-DD");
    if (!checkedKeys.has(key)) {
      checkedKeys.add(key);
      uniqueDates.push(d);
    }
  }

  for (const date of uniqueDates) {
    const unavailable = await isGuardUnavailableForTaskOnDate(
      guardObjectId,
      companyId,
      date,
      timezone
    );
    if (unavailable) {
      return false;
    }
  }

  return true;
};

// Get Active Schedules for Guard
export const getActiveSchedulesForGuard = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const { guardId } = req.query;
    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId as string)) {
      return prepareErrorResponse(req, res, "task.guard_invalid", StatusCodes.BAD_REQUEST);
    }
    const companyId = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const todayLocal = moment.tz(companyAttendanceTz).startOf("day");
    const todayUtc = todayLocal.utc().toDate();

    const queryFilter: any = {
      assigneeId: guardId,
      companyId,
      isDeleted: 0,
      isCancel: 1,
      toDate: { $gte: todayUtc },
    };

    if (userType === UserType.SITE_MANAGEMENT) {
      queryFilter.siteManagementId = new mongoose.Types.ObjectId(userId);
    } else if (userType === UserType.SITE_SUPERVISOR) {
      const supervisorSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
      queryFilter.siteManagementId = { $in: supervisorSiteIds };
    }

    const activeSchedules = await Scheduling.find(queryFilter)
      .populate({
        path: "siteManagementId",
        match: { isActive: 1, isDeleted: 0 },
        select: "name",
      })
      .populate({
        path: "shiftId",
        match: { isActive: 1, isDeleted: 0 },
        select: "startTime endTime",
      })
      .sort({ fromDate: 1 });

    const lng = resolveExportLanguage(req);
    const graceSettings = await getCompanyGraceSettings(String(companyId));
    const formattedSchedules = activeSchedules
      .filter(schedule => schedule.siteManagementId)
      .map(schedule => {
        const siteName = (schedule.siteManagementId as any)?.name || "Unknown Site";
        const fromDateFormatted = localizeExportDigits(
          moment.tz(schedule.fromDate, companyAttendanceTz).locale(lng).format("DD-MMM-YYYY"),
          lng
        );
        const toDateFormatted = localizeExportDigits(
          moment.tz(schedule.toDate, companyAttendanceTz).locale(lng).format("DD-MMM-YYYY"),
          lng
        );
        return {
          scheduleId: schedule._id,
          label: `${siteName} | ${fromDateFormatted} → ${toDateFormatted}`,
          fromDate: schedule.fromDate,
          toDate: schedule.toDate,
          shift: schedule.shiftId ? {
            startTime: (schedule.shiftId as any).startTime,
            endTime: (schedule.shiftId as any).endTime,
          } : null,
          autoCheckoutAfterShiftMinutes: graceSettings.autoCheckoutAfterShiftMinutes,
        };
      });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.Active_schedules_fetched", formattedSchedules);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Create and update task
export const createAndUpdateTask = async (req: Request, res: Response) => {
  try {
    const {
      taskId,
      guardId,
      siteSupervisorId: bodySiteSupervisorId,
      siteId: bodySiteIdLegacy,
      scheduleId,
      title,
      description,
      startDate,
      endDate,
      type,
      daysOfWeek,
      taskDocument,
      removeTaskDocument,
      userType: bodyUserType,
      priority,
    } = req.body;
    const siteSupervisorId = bodySiteSupervisorId || bodySiteIdLegacy;
    const { userType, _id: loginUserID } = req.user as UserPayload;

    await checkUserPermission(loginUserID.toString(), userType, {
      [UserType.COMPANY_ROLE]: taskId
        ? ["task_main_list", "task_main_update"]
        : ["task_main_list", "task_main_add"],
    });

    const assignedUserType = bodyUserType !== undefined ? Number(bodyUserType) : UserType.GUARD;

    if (
      (userType === UserType.SITE_SUPERVISOR || userType === UserType.SITE_MANAGEMENT) &&
      assignedUserType === userType
    ) {
      return prepareErrorResponse(
        req,
        res,
        "task.site_cannot_create_task_for_itself",
        StatusCodes.FORBIDDEN
      );
    }

    // Get current user's company ID from token
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);

    let finalScheduleId: any = null;
    let selectedSchedule: any = null;
    let activeSchedules: any[] = [];

    let task: any = null;

    if (taskId) {
      task = await Task.findOne({ _id: taskId, isDeleted: 0 });
      if (!task) {
        return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
      }

      // Check task permissions: only creator can edit
      if (task.createdBy && task.createdBy.toString() !== loginUserID.toString()) {
        return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.UNPROCESSABLE_ENTITY);
      }

      if (task.status === TaskActiveStatus.INACTIVE) {
        return prepareErrorResponse(req, res, "task.inactive_task_cannot_be_updated", StatusCodes.BAD_REQUEST);
      }

      // Immutable check: type, userType, guardId, siteSupervisorId, scheduleId are ALWAYS immutable on edit.
      // We will simply ignore those fields from the request payload and keep the existing values.
      // We will also keep startDate and endDate immutable if it is a ONE_TIME task.

      const isUserTypeChanged = assignedUserType !== task.userType;
      const isGuardIdChanged = task.userType === UserType.GUARD
        ? (guardId !== task.guardId?.toString())
        : (siteSupervisorId !== task.siteSupervisorId?.toString());
      const isTypeChanged = type !== task.type;

      if (isUserTypeChanged || isGuardIdChanged || isTypeChanged) {
        return prepareErrorResponse(
          req,
          res,
          "task.cannot_modify_immutable_fields",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    const assigneeIdForSchedule =
      assignedUserType === UserType.SITE_SUPERVISOR ? siteSupervisorId : guardId;

    if (assignedUserType === UserType.SITE_SUPERVISOR) {
      const siteSupervisor = await User.findOne({
        _id: siteSupervisorId,
        companyId,
        userType: UserType.SITE_SUPERVISOR,
        isActive: 1,
        isDeleted: 0,
      });

      if (!siteSupervisor) {
        return prepareErrorResponse(req, res, "user.site_not_found", StatusCodes.NOT_FOUND);
      }

      if (userType === UserType.SITE_MANAGEMENT) {
        const assignedSupervisorIds = await getSiteSupervisorUserIdsForSite(
          loginUserID,
          companyId
        );
        const canAssign = assignedSupervisorIds.some(
          (id) => id.toString() === String(siteSupervisorId)
        );
        if (!canAssign) {
          return prepareErrorResponse(
            req,
            res,
            "auth.unauthorized_access",
            StatusCodes.FORBIDDEN
          );
        }
      }
    } else {
      const guard = await User.findOne({
        _id: guardId,
        companyId,
        userType: UserType.GUARD,
        isActive: 1,
        isDeleted: 0,
      });

      if (!guard) {
        return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
      }
    }

    {
      const taskStartInput = startDate?.$date ?? startDate;
      const taskEndInput = (endDate?.$date ?? endDate) || taskStartInput;
      const rangeStart = normalizeJoinDateToStoredInstant(taskStartInput, companyAttendanceTz);
      const rangeEnd = normalizeCompanyLocalDayEndToStoredInstant(taskEndInput, companyAttendanceTz);

      // Active schedules for Employee or Site Supervisor (assigneeId on Scheduling)
      activeSchedules = await Scheduling.find({
        assigneeId: assigneeIdForSchedule,
        companyId,
        isDeleted: 0,
        isCancel: 1,
        toDate: { $gte: rangeStart },
        fromDate: { $lte: rangeEnd },
      }).sort({ createdAt: -1 });

      if (activeSchedules.length === 0) {
        return prepareErrorResponse(
          req,
          res,
          "task.No_active_schedule",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    let finalDaysOfWeek = undefined;
    // Issue 4: Use persisted task.type so we don't accidentally require daysOfWeek for non-WEEKLY updates
    if (type === TaskType.WEEKLY || (task && task.type === TaskType.WEEKLY && daysOfWeek !== undefined)) {
      if (!daysOfWeek || !Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
        return prepareErrorResponse(req, res, "task.days_of_week_required", StatusCodes.BAD_REQUEST);
      }
      const uniqueDays = Array.from(new Set(daysOfWeek));
      if (uniqueDays.some(d => typeof d !== 'number' || d < 0 || d > 6)) {
        return prepareErrorResponse(req, res, "task.invalid_days_of_week", StatusCodes.BAD_REQUEST);
      }
      finalDaysOfWeek = uniqueDays;
    }

    const todayStartCompany = moment.tz(new Date(), attendanceZone).startOf("day").toDate();
    const todayEndCompany = moment.tz(new Date(), attendanceZone).endOf("day").toDate();

    let taskStartDateToSave = startDate?.$date ?? startDate;
    let taskEndDateToSave = endDate?.$date ?? endDate;

    if (type === TaskType.ONE_TIME && !taskId) {
      taskEndDateToSave = taskStartDateToSave;
    }

    if (!taskId) {
      if (taskStartDateToSave) {
        const targetStartDate = normalizeJoinDateToStoredInstant(taskStartDateToSave, companyAttendanceTz);
        const taskStartDate = moment.tz(targetStartDate, companyAttendanceTz).startOf("day");
        const todayStart = moment.tz(companyAttendanceTz).startOf("day");
        if (taskStartDate.isBefore(todayStart)) {
          return prepareErrorResponse(req, res, "task.start_date_cannot_be_past", StatusCodes.BAD_REQUEST);
        }
      }
      if (taskEndDateToSave) {
        const targetEndDate = normalizeCompanyLocalDayEndToStoredInstant(taskEndDateToSave, companyAttendanceTz);
        const taskEndDate = moment.tz(targetEndDate, companyAttendanceTz).startOf("day");
        const todayStart = moment.tz(companyAttendanceTz).startOf("day");
        if (taskEndDate.isBefore(todayStart)) {
          return prepareErrorResponse(req, res, "task.end_date_cannot_be_past", StatusCodes.BAD_REQUEST);
        }
      }
    }


    if (taskId) {
      // Block all edits if it's a One-Time task and it's already in progress or completed
      if (task.type === 3) { // 3 is ONE_TIME
        const activeScheduledTasks = await ScheduledTask.findOne({
          taskId: task._id,
          isDeleted: 0,
          status: { $in: [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.RESCHEDULED] }
        });
        if (activeScheduledTasks) {
          return prepareErrorResponse(req, res, "task.cannot_modify_performed_task", StatusCodes.BAD_REQUEST);
        }
      }
      let newStartDate = task.startDate;
      if (taskStartDateToSave && new Date(taskStartDateToSave).getTime() !== task.startDate.getTime()) {
        newStartDate = normalizeJoinDateToStoredInstant(taskStartDateToSave, companyAttendanceTz);
      }

      let newEndDate = task.endDate;
      if (taskEndDateToSave && new Date(taskEndDateToSave).getTime() !== task.endDate.getTime()) {
        newEndDate = normalizeCompanyLocalDayEndToStoredInstant(taskEndDateToSave, companyAttendanceTz);
      }

      if (task.type === TaskType.ONE_TIME && taskStartDateToSave && new Date(taskStartDateToSave).getTime() !== task.startDate.getTime()) {
        newEndDate = normalizeCompanyLocalDayEndToStoredInstant(taskStartDateToSave, companyAttendanceTz);
      }

      if (newStartDate.getTime() > newEndDate.getTime()) {
        return prepareErrorResponse(req, res, "task.end_date_must_be_after_start_date", StatusCodes.BAD_REQUEST);
      }

      // We skip schedule overlap checks on edit because assignment (and therefore schedule) is immutable.
      // But we still validate that the new date range doesn't completely violate the originally assigned schedule.
      if (task.scheduleId) {
        const originallyAssignedSchedule = await Scheduling.findById(task.scheduleId);
        if (originallyAssignedSchedule) {
          const scheduleStart = new Date(originallyAssignedSchedule.fromDate);
          const scheduleEnd = new Date(originallyAssignedSchedule.toDate);
          const isWithinSelected = newStartDate >= scheduleStart && newEndDate <= scheduleEnd;

          if (!isWithinSelected) {
            return prepareErrorResponse(
              req,
              res,
              "task.Task_dates_must_be_within_schedule",
              StatusCodes.BAD_REQUEST
            );
          }
        }
      }
      // Allow endDate update if not in the past (company-local calendar)
      const todayKey = calendarDateKeyInZone(new Date(), attendanceZone);
      const newEndKey = calendarDateKeyInZone(newEndDate, attendanceZone);
      if (newEndKey < todayKey) {
        return prepareErrorResponse(
          req,
          res,
          "task.end_date_cannot_be_past",
          StatusCodes.BAD_REQUEST
        );
      }

      const existingStartDate = task.startDate;
      const existingEndDate = task.endDate;

      // Issue #13: Check that newStartDate is not in the past. 
      // Why: Throws a validation error similar to endDate so users can't set tasks in the past.
      const newStartKey = calendarDateKeyInZone(newStartDate, attendanceZone);
      if (newStartKey < todayKey && existingStartDate.getTime() !== newStartDate.getTime()) {
        return prepareErrorResponse(
          req,
          res,
          "task.start_date_cannot_be_past",
          StatusCodes.BAD_REQUEST
        );
      }

      const isDateChanging = existingStartDate.getTime() !== newStartDate.getTime() || existingEndDate.getTime() !== newEndDate.getTime();

      const todayStartCompanyNormalized = normalizeJoinDateToStoredInstant(todayStartCompany, companyAttendanceTz);

      if (isDateChanging) {
        // Issue #5: Explicit error for changing startDate of an already started task.
        // Why: Instead of silently ignoring it, this explicitly returns an error ("task.cannot_change_start_date_after_started").
        if (existingStartDate.getTime() !== newStartDate.getTime() && existingStartDate.getTime() < todayStartCompanyNormalized.getTime()) {
          return prepareErrorResponse(req, res, "task.cannot_change_start_date_after_started", StatusCodes.BAD_REQUEST);
        }

        if (existingStartDate.getTime() !== newStartDate.getTime()) {
          const startedTask = await ScheduledTask.exists({ 
            taskId: task._id, 
            isDeleted: 0, 
            status: { $in: [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.RESCHEDULED] } 
          });
          if (startedTask) {
            return prepareErrorResponse(req, res, "task.cannot_change_start_date_after_started", StatusCodes.BAD_REQUEST);
          }
          
          const existingScheduledTask = await ScheduledTask.exists({ taskId: task._id, isDeleted: 0 });
          if (existingScheduledTask) {
            return prepareErrorResponse(req, res, "task.delete_scheduled_task_first", StatusCodes.BAD_REQUEST);
          }
        }
      }

      // Issue #5 continued: Safe to update unconditionally now since we explicitly blocked illegal past updates above.
      if (existingStartDate.getTime() !== newStartDate.getTime()) {
        task.startDate = newStartDate;
      }
      if (existingEndDate.getTime() !== newEndDate.getTime()) {
        task.endDate = newEndDate;
      }

      // Issue #6: Update logic to only apply changes if values are truthy.
      // Why: Prevents empty strings/undefined from wiping out existing data unconditionally.
      task.title = title || task.title;
      task.description = description || task.description;
      if (priority !== undefined) {
        task.priority = priority;
      }
      // Issue 4: Ensure daysOfWeek is only updated when intentionally provided for WEEKLY tasks
      if (task.type === TaskType.WEEKLY && finalDaysOfWeek !== undefined) {
        task.daysOfWeek = finalDaysOfWeek;
      } else if (task.type !== TaskType.WEEKLY) {
        task.daysOfWeek = undefined;
      }

      {
        const editAssigneeId =
          task.userType === UserType.SITE_SUPERVISOR
            ? task.siteSupervisorId?.toString()
            : task.guardId?.toString();
        if (editAssigneeId) {
          const isAvailable = await validateGuardAvailableForTaskAssignment({
            guardId: editAssigneeId,
            companyId: new mongoose.Types.ObjectId(String(companyId)),
            timezone: attendanceZone,
            type: task.type,
            rangeStart: newStartDate,
            rangeEnd: newEndDate,
            daysOfWeek: task.type === TaskType.WEEKLY ? (finalDaysOfWeek ?? task.daysOfWeek) : undefined,
          });
          if (!isAvailable) {
            return prepareErrorResponse(
              req,
              res,
              "task.guard_unavailable_on_task_date",
              StatusCodes.BAD_REQUEST
            );
          }
        }
      }

      await task.save();

      // Schedule immediately if needed after update
      await scheduleImmediateTaskIfNeeded(task, attendanceZone, true);

      if (existingEndDate.getTime() !== newEndDate.getTime()) {
        const endOfDayNewEndDate = moment.tz(newEndDate, companyAttendanceTz).endOf("day").toDate();
        await ScheduledTask.updateMany(
          { taskId: task._id, isDeleted: 0, startDate: { $gt: endOfDayNewEndDate } },
          { $set: { isDeleted: 1 } }
        );
      }

      if (Array.isArray(removeTaskDocument) && removeTaskDocument.length > 0) {
        await uploadHelper.removeDocuments(
          removeTaskDocument,
          req.user._id.toString(),
          UserDocumentType.TASK
        );
      }
    } else {

      const rangeStart = normalizeJoinDateToStoredInstant(
        taskStartDateToSave,
        companyAttendanceTz
      );
      const rangeEnd = normalizeCompanyLocalDayEndToStoredInstant(
        taskEndDateToSave,
        companyAttendanceTz
      );

      if (
        assignedUserType === UserType.GUARD ||
        assignedUserType === UserType.SITE_SUPERVISOR
      ) {
        if (type === TaskType.ONE_TIME && scheduleId) {
          finalScheduleId = scheduleId;
          const matchedSchedule = activeSchedules.find(s => s._id.toString() === finalScheduleId.toString());
          if (!matchedSchedule) {
            return prepareErrorResponse(req, res, "task.schedule_invalid", StatusCodes.BAD_REQUEST);
          }
          selectedSchedule = matchedSchedule;

          const sStart = new Date(selectedSchedule.fromDate);
          const sEnd = new Date(selectedSchedule.toDate);
          if (rangeStart < sStart || rangeEnd > sEnd) {
            return prepareErrorResponse(req, res, "task.Task_dates_must_be_within_schedule", StatusCodes.BAD_REQUEST);
          }
        } else if (type === TaskType.ONE_TIME) {
          // Find overlapping schedules
          const overlappingSchedules = activeSchedules.filter(s => {
            const sStart = new Date(s.fromDate);
            const sEnd = new Date(s.toDate);
            return rangeStart <= sEnd && rangeEnd >= sStart;
          });

          if (overlappingSchedules.length === 0) {
            return prepareErrorResponse(
              req,
              res,
              "task.Task_dates_must_be_within_schedule",
              StatusCodes.BAD_REQUEST
            );
          }

          // Validate dates fall entirely within at least one schedule bounds
          const encompassingSchedules = overlappingSchedules.filter(s => {
            const sStart = new Date(s.fromDate);
            const sEnd = new Date(s.toDate);
            return rangeStart >= sStart && rangeEnd <= sEnd;
          });

          if (encompassingSchedules.length === 0) {
            return prepareErrorResponse(
              req,
              res,
              "task.Task_cannot_span_multiple_schedules",
              StatusCodes.BAD_REQUEST
            );
          }

          // Auto-select the most recent encompassing schedule
          selectedSchedule = encompassingSchedules[0];
          finalScheduleId = selectedSchedule._id;
        } else {
          // Use provided scheduleId for DAILY and WEEKLY tasks
          finalScheduleId = scheduleId;
          const matchedSchedule = activeSchedules.find(s => s._id.toString() === finalScheduleId.toString());
          if (!matchedSchedule) {
            return prepareErrorResponse(req, res, "task.schedule_invalid", StatusCodes.BAD_REQUEST);
          }
          selectedSchedule = matchedSchedule;

          const sStart = new Date(selectedSchedule.fromDate);
          const sEnd = new Date(selectedSchedule.toDate);
          if (rangeStart < sStart || rangeEnd > sEnd) {
            return prepareErrorResponse(req, res, "task.Task_dates_must_be_within_schedule", StatusCodes.BAD_REQUEST);
          }
        }

        if (
          userType === UserType.SITE_MANAGEMENT &&
          selectedSchedule.siteManagementId?.toString() !== loginUserID.toString()
        ) {
          return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        if (userType === UserType.SITE_SUPERVISOR) {
          const supervisorSiteIds = await getSiteSupervisorAssignedSiteIds(
            loginUserID,
            companyId
          );
          const scheduleSiteId = selectedSchedule.siteManagementId?.toString();
          const canUseSchedule = supervisorSiteIds.some(
            (id) => id.toString() === scheduleSiteId
          );
          if (!canUseSchedule) {
            return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
          }
        }

        // Today stays a valid start day until the shift ends, plus auto-checkout grace.
        // A 17:00–23:00 shift is still running at 23:32 when grace is 120 minutes.
        const populatedSchedule = await Scheduling.findById(selectedSchedule._id).populate("shiftId");
        if (populatedSchedule && populatedSchedule.shiftId) {
          const shift = populatedSchedule.shiftId as any;
          if (shift.startTime && shift.endTime) {
            const currentLocalTime = moment.tz(companyAttendanceTz);

            const targetStartDate = taskStartDateToSave ? normalizeJoinDateToStoredInstant(taskStartDateToSave, companyAttendanceTz) : (task ? task.startDate : new Date());
            const targetEndDate = taskEndDateToSave ? normalizeCompanyLocalDayEndToStoredInstant(taskEndDateToSave, companyAttendanceTz) : (task ? task.endDate : new Date());

            // Check if today falls within task's active date range
            const todayStart = moment.tz(companyAttendanceTz).startOf("day");
            const taskStartDate = moment.tz(targetStartDate, companyAttendanceTz).startOf("day");
            const taskEndDate = moment.tz(targetEndDate, companyAttendanceTz).endOf("day");

            const isWithinRange = todayStart.isSameOrAfter(taskStartDate) && todayStart.isSameOrBefore(taskEndDate);

            // Check if today is one of the days of week
            const currentDayOfWeek = todayStart.day();
            const isTodayActive = !daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.includes(currentDayOfWeek);

            if (isWithinRange && isTodayActive) {
              const shiftEndToday = getShiftEndTimeForDay(shift.startTime, shift.endTime, todayStart, companyAttendanceTz);
              if (shiftEndToday) {
                const graceSettings = await getCompanyGraceSettings(companyId);
                const windowEnd = shiftEndToday.clone().add(
                  graceSettings.autoCheckoutAfterShiftMinutes || 0,
                  "minutes"
                );
                if (currentLocalTime.isAfter(windowEnd)) {
                  return prepareErrorResponse(
                    req,
                    res,
                    "task.guard_shift_has_ended",
                    StatusCodes.BAD_REQUEST
                  );
                }
              }
            }
          }
        }
      }

      {
        const createAssigneeId =
          assignedUserType === UserType.SITE_SUPERVISOR
            ? siteSupervisorId
            : guardId;
        if (createAssigneeId) {
          const isAvailable = await validateGuardAvailableForTaskAssignment({
            guardId: String(createAssigneeId),
            companyId: new mongoose.Types.ObjectId(String(companyId)),
            timezone: attendanceZone,
            type,
            rangeStart,
            rangeEnd,
            daysOfWeek: type === TaskType.WEEKLY ? finalDaysOfWeek : undefined,
          });
          if (!isAvailable) {
            return prepareErrorResponse(
              req,
              res,
              "task.guard_unavailable_on_task_date",
              StatusCodes.BAD_REQUEST
            );
          }
        }
      }

      // Creating new task
      task = await Task.create({
        guardId: assignedUserType === UserType.GUARD ? guardId : null,
        siteSupervisorId: assignedUserType === UserType.SITE_SUPERVISOR ? siteSupervisorId : null,
        siteManagementId: selectedSchedule?.siteManagementId || null,
        scheduleId: finalScheduleId,
        title,
        description,
        startDate: rangeStart,
        endDate: rangeEnd,
        type,
        daysOfWeek: type === TaskType.WEEKLY ? finalDaysOfWeek : undefined,
        userType: assignedUserType,
        createdBy: loginUserID,
        status: TaskActiveStatus.ACTIVE,
        priority,
        isDeleted: 0,
      });

      // Schedule immediately if needed for new task
      await scheduleImmediateTaskIfNeeded(task, attendanceZone, false);
    }

    // Upload attached documents if any
    if (Array.isArray(taskDocument) && taskDocument.length > 0) {
      await uploadHelper.createDocuments(
        taskDocument,
        req.user._id,
        UserDocumentType.TASK,
        task._id
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      taskId ? "task.Task_Updated" : "task.Task_Created",
      task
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

// Get task
export const getTask = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const guardId = req.query.guardId as string;
    const siteIdParam = (req.query.siteManagementId || req.query.siteId) as string;
    const type = req.query.type as string;
    const userType = req.query.userType as string;
    const status = req.query.status as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const createdBy = (req.query.createdBy as string)?.trim();
    const pendingApproval = req.query.pendingApproval as string;
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));

    const matchStage: any = {
      isDeleted: 0,
    };

    const reqUser = (req as any).user;
    if (reqUser?.userType === UserType.SITE_MANAGEMENT) {
      // Site-scoped: company-created tasks for this site, plus SM/SS-linked tasks.
      const siteIdObj = new mongoose.Types.ObjectId(reqUser.id);
      const supervisorUserIds = await getSiteSupervisorUserIdsForSite(siteIdObj, companyId);
      matchStage.$or = [
        { siteManagementId: siteIdObj },
        ...(supervisorUserIds.length
          ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
          : []),
      ];
    } else if (reqUser?.userType === UserType.SITE_SUPERVISOR) {
      // Tasks assigned to this SS, plus employee tasks at their assigned sites.
      const ssUserId = new mongoose.Types.ObjectId(String(reqUser.id || reqUser._id));
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(ssUserId, companyId);
      matchStage.$or = [
        { siteSupervisorId: ssUserId },
        ...(assignedSiteIds.length
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ];
    }

    if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
      // Guard tasks store siteManagementId; SS tasks store siteSupervisorId only —
      // include supervisors assigned to the selected Site Management.
      const siteIdObj = new mongoose.Types.ObjectId(siteIdParam);
      const supervisorUserIds = await getSiteSupervisorUserIdsForSite(siteIdObj, companyId);
      const filterQuery = {
        $or: [
          { siteManagementId: siteIdObj },
          ...(supervisorUserIds.length
            ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
            : []),
        ],
      };

      if (matchStage.$or) {
        matchStage.$and = [
          { $or: matchStage.$or },
          filterQuery
        ];
        delete matchStage.$or;
      } else {
        matchStage.$or = filterQuery.$or;
      }
    } else if (guardId) {
      const guardIdObj = new mongoose.Types.ObjectId(guardId);
      const filterQuery = {
        $or: [
          { guardId: guardIdObj },
          { siteSupervisorId: guardIdObj }
        ]
      };

      if (matchStage.$or) {
        matchStage.$and = [
          { $or: matchStage.$or },
          filterQuery
        ];
        delete matchStage.$or;
      } else {
        matchStage.$or = filterQuery.$or;
      }
    }
    if (type) {
      matchStage.type = +type;
    }
    if (userType) {
      matchStage.userType = +userType;
    }
    if (status) {
      matchStage.status = +status;
    }
    if (startDate && endDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      // Show tasks that overlap with the selected filter range
      matchStage.startDate = { $lte: filterEnd };
      matchStage.endDate = { $gte: filterStart };
    } else if (startDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      matchStage.endDate = { $gte: filterStart };
    } else if (endDate) {
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      matchStage.startDate = { $lte: filterEnd };
    }

    const pipeline: any = [
      { $match: matchStage },

      ...(pendingApproval === String(TaskApprovedStatus.PENDING) ? [
        {
          $lookup: {
            from: "scheduledtasks",
            let: { tId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$taskId", "$$tId"] },
                      { $eq: ["$status", TaskStatus.COMPLETED] },
                      { $eq: ["$isApproved", TaskApprovedStatus.PENDING] },
                      { $eq: ["$isDeleted", 0] },
                    ]
                  }
                }
              },
              { $sort: { updatedAt: -1 } },
              { $limit: 1 }
            ],
            as: "pendingApprovals"
          }
        },
        { $match: { "pendingApprovals.0": { $exists: true } } },
        { $addFields: { latestPendingDate: { $arrayElemAt: ["$pendingApprovals.updatedAt", 0] } } }
      ] : []),

      // Lookup task documents
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "taskDocuments",
        },
      },

      // Lookup assignee: guard tasks → guardId; site tasks → siteSupervisorId (avoid matching both)
      {
        $lookup: {
          from: "users",
          let: {
            assigneeId: {
              $cond: [{ $eq: ["$userType", UserType.SITE_SUPERVISOR] }, "$siteSupervisorId", "$guardId"],
            },
          },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$assigneeId"] },
              },
            },
          ],
          as: "guardInfo",
        },
      },
      { $unwind: { path: "$guardInfo", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "schedulings",
          let: { scheduleId: "$scheduleId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$_id", "$$scheduleId"]
                }
              }
            },
            {
              $lookup: {
                from: "users",
                localField: "siteManagementId",
                foreignField: "_id",
                as: "siteInfo"
              }
            },
            { $unwind: { path: "$siteInfo", preserveNullAndEmptyArrays: true } },
          ],
          as: "scheduleObj"
        }
      },
      { $unwind: { path: "$scheduleObj", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "createdBy",
          foreignField: "_id",
          as: "creatorInfo",
        },
      },
      { $unwind: { path: "$creatorInfo", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "guardInfo.companyId": new mongoose.Types.ObjectId(companyId),
          "guardInfo.isDeleted": 0,
        },
      },
      ...(createdBy
        ? [
          {
            $match: {
              "creatorInfo.name": { $regex: createdBy, $options: "i" },
            },
          },
        ]
        : []),

      // Optional search by task title or guard name
      ...(search
        ? [
          {
            $match: {
              $or: [
                { title: { $regex: search, $options: "i" } },
                { "guardInfo.name": { $regex: search, $options: "i" } },
              ],
            },
          },
        ]
        : []),

      // Check if any scheduled task is started
      {
        $lookup: {
          from: "scheduledtasks",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$taskId", "$$taskId"] },
                    { $in: ["$status", [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.RESCHEDULED]] },
                    { $eq: ["$isDeleted", 0] }
                  ]
                }
              }
            },
            { $limit: 1 }
          ],
          as: "startedScheduledTasks"
        }
      },
      // Sub-task totals (scheduled tasks) + pending approval count
      {
        $lookup: {
          from: "scheduledtasks",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$taskId", "$$taskId"] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                pendingApproval: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$status", TaskStatus.COMPLETED] },
                          { $eq: ["$isApproved", TaskApprovedStatus.PENDING] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          as: "scheduledTaskStats",
        },
      },
      {
        $addFields: {
          hasStartedScheduledTasks: { $gt: [{ $size: "$startedScheduledTasks" }, 0] },
          scheduledTaskCount: {
            $ifNull: [{ $arrayElemAt: ["$scheduledTaskStats.total", 0] }, 0],
          },
          pendingApprovalCount: {
            $ifNull: [{ $arrayElemAt: ["$scheduledTaskStats.pendingApproval", 0] }, 0],
          },
        }
      },
      // Group by task to ensure uniqueness
      {
        $group: {
          _id: "$_id",
          title: { $first: "$title" },
          description: { $first: "$description" },
          startDate: { $first: "$startDate" },
          endDate: { $first: "$endDate" },
          type: { $first: "$type" },
          status: { $first: "$status" },
          priority: { $first: "$priority" },
          scheduleId: { $first: "$scheduleId" },
          userType: { $first: "$userType" },
          guardId: { $first: "$guardId" },
          siteSupervisorId: { $first: "$siteSupervisorId" },
          daysOfWeek: { $first: "$daysOfWeek" },
          createdAt: { $first: "$createdAt" },
          hasStartedScheduledTasks: { $first: "$hasStartedScheduledTasks" },
          scheduledTaskCount: { $first: "$scheduledTaskCount" },
          pendingApprovalCount: { $first: "$pendingApprovalCount" },
          guard: {
            $first: {
              _id: "$guardInfo._id",
              name: "$guardInfo.name",
              email: "$guardInfo.email",
              mobile: "$guardInfo.mobile",
              isActive: "$guardInfo.isActive",
              companyId: "$guardInfo.companyId",
            },
          },
          scheduleObj: { $first: "$scheduleObj" },
          taskDocuments: { $first: "$taskDocuments" },
          createdBy: {
            $first: {
              _id: "$creatorInfo._id",
              name: "$creatorInfo.name"
            }
          },
        },
      },

      {
        $facet: {
          data: [
            { $sort: pendingApproval === String(TaskApprovedStatus.PENDING) ? { latestPendingDate: -1 } : { createdAt: sortOrder } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                status: 1,
                priority: 1,
                scheduleId: 1,
                userType: 1,
                guardId: 1,
                siteSupervisorId: 1,
                daysOfWeek: 1,
                createdAt: 1,
                hasStartedScheduledTasks: 1,
                scheduledTaskCount: 1,
                pendingApprovalCount: 1,
                guard: 1,
                createdBy: 1,
                scheduleObj: 1,
                taskDocument: {
                  $map: {
                    input: "$taskDocuments",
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
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await Task.aggregate(pipeline);
    const tasks = result[0]?.data?.map((t: any) => {
      if (t.scheduleObj) {
        const siteName = t.scheduleObj.siteInfo?.name || "Unknown Site";
        const fromDateFormatted = moment(t.scheduleObj.fromDate).format("DD-MM-YYYY");
        const toDateFormatted = moment(t.scheduleObj.toDate).format("DD-MM-YYYY");
        t.scheduleLabel = `${siteName} | ${fromDateFormatted} to ${toDateFormatted}`;
      }
      // One assignee object only: `guard` for employees, `siteSupervisor` for SS.
      if (t.userType === UserType.SITE_SUPERVISOR) {
        t.siteSupervisor = t.guard || null;
        delete t.guard;
      }
      return t;
    }) || [];
    const total = result[0]?.total[0]?.count || 0;

    const meta = {
      total,
      page: page || 1,
      limit: limit || total,
    };

    return await preparePaginationResponse(StatusCodes.OK, req, res, tasks, meta);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get task details
export const getTaskDetails = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const taskId = req.query.taskId as string;
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const type = req.query.type as string;
    const status = req.query.status as string;
    const guardId = req.query.guardId as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const isApproved = req.query.isApproved as string;

    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return prepareErrorResponse(req, res, "task.Invalid_Task_Id", StatusCodes.BAD_REQUEST);
    }
    const match: any = {
      taskId: new mongoose.Types.ObjectId(taskId),
      isDeleted: 0,
    };

    if (startDate && endDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      // Show scheduled tasks whose startDate AND endDate both fall within the selected filter range
      match.startDate = { $gte: filterStart, $lte: filterEnd };
      match.endDate = { $lte: filterEnd };
    } else if (startDate) {
      match.startDate = { $gte: normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz) };
    } else if (endDate) {
      match.endDate = { $lte: normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz) };
    }
    if (type) {
      match.type = +type;
    }
    if (guardId) {
      match.guardId = new mongoose.Types.ObjectId(guardId);
    }
    const incompleteFilter = String(status || "").toLowerCase() === "incomplete";
    if (incompleteFilter) {
      match.status = {
        $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED],
      };
      match.$and = [
        ...(match.$and || []),
        { $or: [{ skipReason: null }, { skipReason: { $exists: false } }] },
      ];
    } else if (status) {
      match.status = +status;
    }
    if (isApproved) {
      match.isApproved = +isApproved;
    }

    const result = await ScheduledTask.aggregate([
      {
        $match: match,
      },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                userType: 1,
                priority: 1,
                scheduleId: 1,
                guardId: 1,
                siteSupervisorId: 1,
                daysOfWeek: 1,
                createdBy: 1,
              },
            },
          ],
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "task.createdBy",
          foreignField: "_id",
          as: "creatorInfo",
        },
      },
      {
        $addFields: {
          "task.createdBy": {
            $let: {
              vars: {
                creator: { $arrayElemAt: ["$creatorInfo", 0] },
              },
              in: {
                _id: "$$creator._id",
                name: "$$creator.name",
              },
            },
          },
        },
      },
      {
        $lookup: {
          from: "users",
          let: {
            assigneeId: {
              $cond: [{ $eq: ["$userType", UserType.SITE_SUPERVISOR] }, "$siteSupervisorId", "$guardId"],
            },
          },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$assigneeId"] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                companyId: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "guard.companyId": new mongoose.Types.ObjectId(companyId),
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      { $unwind: { path: "$schedule", preserveNullAndEmptyArrays: true } },

      // Lookup documents uploaded when the task was created
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$taskId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
          as: "taskDocuments",
        },
      },

      // Lookup scheduled task documents
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.SCHEDULED_TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
          as: "scheduledTaskDocuments",
        },
      },
      {
        $project: {
          _id: 1,
          startDate: 1,
          endDate: 1,
          type: 1,
          attempts: 1,
          status: 1,
          skipReason: 1,
          halfDayLeave: 1,
          rescheduledFromDate: 1,
          rescheduledFromSkipReason: 1,
          isApproved: 1,
          approvedAt: 1,
          scheduleId: 1,
          userType: 1,
          guard: 1,
          task: 1,
          schedule: 1,
          createdAt: 1,
          taskDocuments: 1,
          scheduledTaskDocuments: 1,
          incompletePenaltyDecision: 1,
          incompletePenaltyAmount: 1,
          incompletePenaltyComments: 1,
          incompletePenaltyDecidedAt: 1,
        },
      },
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1, startDate: -1, endDate: -1 } },
            // Incomplete is deadline-based; paginate after deadline filter below.
            ...(!incompleteFilter && page && limit
              ? [{ $skip: skip }, { $limit: limit }]
              : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);
    if (!result[0]?.data) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    let dataWithDeadline = await attachDeadlineAtToScheduledTasks(
      result[0]?.data || [],
      companyId
    );
    let totalCount = result[0]?.total[0]?.count || 0;

    if (incompleteFilter) {
      const now = new Date();
      dataWithDeadline = dataWithDeadline.filter(
        (row) => isOpenTaskStatus(row.status) && isPastDeadline(row.deadlineAt, now)
      );
      totalCount = dataWithDeadline.length;
      if (page && limit) {
        dataWithDeadline = dataWithDeadline.slice(skip, skip + limit);
      }
    }

    dataWithDeadline = await attachIncompletePenaltyLockMeta(dataWithDeadline, companyId);

    return await preparePaginationResponse(StatusCodes.OK, req, res, dataWithDeadline, {
      total: totalCount,
      page: page || 1,
      limit: limit || totalCount || 0,
    });
  } catch (error: any) {
    console.log(error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get single scheduled task details
export const getScheduleTaskDetails = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const scheduledTaskId = req.query.scheduledTaskId as string;

    if (!scheduledTaskId || !mongoose.Types.ObjectId.isValid(scheduledTaskId)) {
      return prepareErrorResponse(req, res, "task.Invalid_Scheduled_Task_Id", StatusCodes.BAD_REQUEST);
    }

    const matchStage: any = {
      _id: new mongoose.Types.ObjectId(scheduledTaskId),
      isDeleted: 0,
    };

    if (userType === UserType.SITE_SUPERVISOR) {
      const siteIdObj = new mongoose.Types.ObjectId(String(userId));
      matchStage.$or = [
        { siteSupervisorId: siteIdObj },
        { siteManagementId: siteIdObj },
      ];
    } else if (userType === UserType.GUARD) {
      matchStage.guardId = new mongoose.Types.ObjectId(String(userId));
    }

    const result = await ScheduledTask.aggregate([
      {
        $match: matchStage,
      },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                userType: 1,
                priority: 1,
                scheduleId: 1,
                guardId: 1,
                siteSupervisorId: 1,
                daysOfWeek: 1,
                createdBy: 1,
              },
            },
          ],
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
      // Lookup scheduled task documents
      {
        $lookup: {
          from: "documents",
          let: { scheduledTaskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$scheduledTaskId"] },
                    { $eq: ["$type", UserDocumentType.SCHEDULED_TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
          as: "scheduledTaskDocuments",
        },
      },
      {
        $project: {
          _id: 1,
          startDate: 1,
          endDate: 1,
          type: 1,
          attempts: 1,
          status: 1,
          skipReason: 1,
          halfDayLeave: 1,
          rescheduledFromDate: 1,
          rescheduledFromSkipReason: 1,
          isApproved: 1,
          approvedAt: 1,
          scheduleId: 1,
          userType: 1,
          visibleToAssignee: 1,
          task: 1,
          scheduledTaskDocuments: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ]);

    if (!result || result.length === 0) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    const taskRow = result[0];
    const isOwnAssignedTask =
      userType === UserType.GUARD ||
      (userType === UserType.SITE_SUPERVISOR &&
        Number(taskRow.userType) === UserType.SITE_SUPERVISOR);
    if (isOwnAssignedTask && taskRow.visibleToAssignee !== true) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.Task_Details_fetched_successfully", taskRow);
  } catch (error: any) {
    console.log(error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get scheduled task
export const getScheduledTask = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const status = req.query.status as string;
    const type = req.query.type as string;
    const isApproved = req.query.isApproved as string;

    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));

    const match: any = {
      isDeleted: 0,
      // Set once on that day's check-in. Old rows are not rechecked against attendance.
      visibleToAssignee: true,
    };

    if (userType === UserType.SITE_SUPERVISOR) {
      match.siteSupervisorId = new mongoose.Types.ObjectId(userId);
      match.userType = UserType.SITE_SUPERVISOR;
    } else if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(userId);
      // Leave / holiday / week-off rows are company records — hide from the guard.
      match.$and = [{ $or: [{ skipReason: null }, { skipReason: { $exists: false } }] }];
    }

    if (startDate || endDate) {
      if (startDate) {
        match.startDate = {
          $gte: normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz),
        };
      }
      if (endDate) {
        match.endDate = {
          $lte: normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz),
        };
      }
    }
    const incompleteFilter = String(status || "").toLowerCase() === "incomplete";
    if (incompleteFilter) {
      match.status = {
        $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED],
      };
      match.$and = [
        ...(match.$and || []),
        { $or: [{ skipReason: null }, { skipReason: { $exists: false } }] },
      ];
    } else if (status) {
      match.status = +status;
    }
    if (type) {
      match.type = +type;
    }
    if (isApproved) {
      match.isApproved = +isApproved;
    }
    const tasks = await ScheduledTask.aggregate([
      {
        $match: match,
      },
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$taskId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "taskDocuments",
        },
      },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "createdBy",
                foreignField: "_id",
                as: "creatorInfo",
              },
            },
            {
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                isDeleted: 1,
                userType: 1,
                priority: 1,
                scheduleId: 1,
                guardId: 1,
                siteSupervisorId: 1,
                daysOfWeek: 1,
                createdBy: {
                  $first: "$creatorInfo"
                }
              },
            }
          ],
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "task.isDeleted": 0,
        },
      },
      {
        $lookup: {
          from: "users",
          let: {
            assigneeId: {
              $cond: [{ $eq: ["$userType", UserType.SITE_SUPERVISOR] }, "$siteSupervisorId", "$guardId"],
            },
          },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$assigneeId"] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                isDeleted: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, fromDate: 1, toDate: 1 } }],
          as: "schedule",
        },
      },
      { $unwind: { path: "$schedule", preserveNullAndEmptyArrays: true } },
      {
        $sort: {
          createdAt: -1,
          startDate: 1,
        },
      },
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.SCHEDULED_TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
          as: "scheduledTaskDocuments",
        },
      },
      {
        $project: {
          _id: 1,
          startDate: 1,
          endDate: 1,
          type: 1,
          attempts: 1,
          status: 1,
          skipReason: 1,
          halfDayLeave: 1,
          rescheduledFromDate: 1,
          rescheduledFromSkipReason: 1,
          isApproved: 1,
          approvedAt: 1,
          scheduleId: 1,
          userType: 1,
          guard: 1,
          task: 1,
          schedule: 1,
          createdAt: 1,
          scheduledTaskDocuments: 1,
          taskDocuments: {
            $map: {
              input: "$taskDocuments",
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
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1, startDate: -1, endDate: -1 } },
            ...(!incompleteFilter && page && limit
              ? [{ $skip: skip }, { $limit: limit }]
              : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    let dataWithDeadline = await attachDeadlineAtToScheduledTasks(
      tasks[0]?.data || [],
      companyId
    );
    let totalCount = tasks[0]?.total[0]?.count || 0;

    if (incompleteFilter) {
      const now = new Date();
      dataWithDeadline = dataWithDeadline.filter(
        (row) => isOpenTaskStatus(row.status) && isPastDeadline(row.deadlineAt, now)
      );
      totalCount = dataWithDeadline.length;
      if (page && limit) {
        dataWithDeadline = dataWithDeadline.slice(skip, skip + limit);
      }
    }

    dataWithDeadline = await attachIncompletePenaltyLockMeta(dataWithDeadline, companyId);

    return preparePaginationResponse(StatusCodes.OK, req, res, dataWithDeadline, {
      total: totalCount,
      page: page || 1,
      limit: limit || totalCount || 0,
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

// Update task status
export const updateTask = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const { taskId, type, note, status, scheduleDocument, scheduleremoveDocument } = req.body;

    const queryFilter: any = { _id: taskId, isDeleted: 0 };
    if (userType === UserType.SITE_SUPERVISOR) {
      queryFilter.siteSupervisorId = userId;
    } else {
      queryFilter.guardId = userId;
    }

    const alreadyCancelled: any = await ScheduledTask.findOne({
      _id: taskId,
      status: TaskStatus.CANCELED,
      isDeleted: 0,
    });
    if (alreadyCancelled) {
      return prepareErrorResponse(req, res, "task.task_already_cancelled", StatusCodes.BAD_REQUEST);
    }

    const task: any = await ScheduledTask.findOne(queryFilter)
      .populate({ path: "guardId", select: "companyId name" })
      .populate({ path: "siteSupervisorId", select: "companyId name" })
      .populate({ path: "taskId" });

    if (!task) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    if (hasTaskSkipReason(task)) {
      return prepareErrorResponse(req, res, "task.cannot_update_skipped_task", StatusCodes.BAD_REQUEST);
    }

    if (task.visibleToAssignee !== true) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    const currentAttempt = getCurrentTaskAttempt(task);

    // Guard-only: must be checked in at API call time (company TZ), and cannot keep/set Pending status.
    if (userType === UserType.GUARD) {
      const companyIdForAttendance: any =
        task?.guardId?.companyId?.toString() || (await getCompanyId(req));
      const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyIdForAttendance));
      const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
      const apiCallTime = moment.tz(attendanceZone).toDate();

      const activeAttendance = await Attendance.findOne({
        userId,
        isDeleted: 0,
        autoCheckedOut: false,
        checkIn: { $lte: apiCallTime },
        checkOut: null,
      }).select("_id");

      if (!activeAttendance) {
        return prepareErrorResponse(req, res, "task.guard_must_check_in", StatusCodes.BAD_REQUEST);
      }

      if (status === TaskStatus.PENDING) {
        return prepareErrorResponse(req, res, "task.Cannot_revert_to_pending", StatusCodes.BAD_REQUEST);
      }

      if (
        currentAttempt.status === TaskStatus.PENDING &&
        (status === undefined || status === null || status === TaskStatus.PENDING)
      ) {
        return prepareErrorResponse(
          req,
          res,
          "task.cannot_update_while_pending",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    let eventDocuments: string[] = [];
    const eventStatus = (status ?? currentAttempt.status) as TaskStatus;

    if (type === 1 || type === 3) {
      if (currentAttempt.status === TaskStatus.IN_PROGRESS && status === TaskStatus.PENDING) {
        return prepareErrorResponse(req, res, "task.Cannot_revert_to_pending", StatusCodes.BAD_REQUEST);
      }
      if (currentAttempt.status === TaskStatus.COMPLETED && (status === TaskStatus.PENDING || status === TaskStatus.IN_PROGRESS)) {
        return prepareErrorResponse(req, res, "task.Cannot_revert_from_completed", StatusCodes.BAD_REQUEST);
      }
      if (status === TaskStatus.COMPLETED && isOpenTaskStatus(currentAttempt.status)) {
        const companyIdForDeadline: any =
          task?.guardId?.companyId?.toString() ||
          task?.siteSupervisorId?.companyId?.toString() ||
          (await getCompanyId(req));
        if (companyIdForDeadline) {
          const deadlineAt = await computeScheduledTaskDeadlineAt(task, companyIdForDeadline);
          if (isPastDeadline(deadlineAt)) {
            return prepareErrorResponse(
              req,
              res,
              "task.cannot_complete_past_deadline",
              StatusCodes.BAD_REQUEST
            );
          }
        }
      }
      // const companyId = task?.guardId?.companyId?.toString() || task?.siteSupervisorId?.companyId?.toString();
      // const taskTitle = task?.taskId?.title;
      // const taskMongoId = task?._id?.toString();
      // const createdBy = task?.taskId?.createdBy?.toString();


      /* 
      // === OLD BROADCAST NOTIFICATION LOGIC (Commented out for future use) ===
      const companyId = task?.guardId?.companyId?.toString() || task?.siteSupervisorId?.companyId?.toString();
      
      // send to company
      if (companyId) {
        await sendNotification({
          senderId: userId?.toString(),
          recipientId: companyId,
          notificationType: NotificationType.TASK_STATUS_UPDATE,
          taskMongoId,
          taskStatus: status,
        });

        // send notification to supervisor
        const supervisors = await findSupervisorsByCompany(companyId);

        if (supervisors.length > 0) {
          for (const supervisor of supervisors) {
            const isUserPermission = await isPermission(
              supervisor?._id.toString(),
              UserType.COMPANY_ROLE,
              { [UserType.COMPANY_ROLE]: ["task_scheduled_list"] }
            );
            if (isUserPermission) {
              await sendNotification({
                senderId: userId?.toString(),
                recipientId: supervisor?._id.toString(),
                notificationType: NotificationType.TASK_STATUS_UPDATE,
                taskMongoId,
                taskStatus: status,
              });
            }
          }
        }
      }

      // send to sites
      if (userType !== UserType.SITE_SUPERVISOR) {
        const activeSchedules = await Scheduling.findOne({
          assigneeId: userId,
          isDeleted: 0,
          isCancel: 1,
          $or: [
            {
              fromDate: { $lte: task.startDate },
              toDate: { $gte: task.startDate },
            },
          ],
        }).lean();

        if (activeSchedules) {
          await sendNotification({
            senderId: userId?.toString(),
            recipientId: activeSchedules?.siteManagementId?.toString(),
            notificationType: NotificationType.TASK_STATUS_UPDATE,
            taskMongoId,
            taskStatus: status,
          });
        }
      }
      */
    }

    // type 1 = status only, 2 = note/docs, 3 = status + note/docs.
    // Also accept note/docs on type 1 when completing — clients often send
    // scheduleDocument with status=COMPLETED without switching type to 3.
    const hasIncomingDocs =
      (Array.isArray(scheduleDocument) && scheduleDocument.length > 0) ||
      (Array.isArray(scheduleremoveDocument) && scheduleremoveDocument.length > 0) ||
      Array.isArray(req.body.images);
    const shouldProcessDocuments =
      type === 2 ||
      type === 3 ||
      (status === TaskStatus.COMPLETED && hasIncomingDocs);

    if (shouldProcessDocuments) {
      const imagesProvided = Array.isArray(req.body.images);
      if (imagesProvided) {
        eventDocuments = req.body.images.filter(
          (image: unknown): image is string => typeof image === "string" && image.length > 0
        );
      }

      if (Array.isArray(scheduleremoveDocument) && scheduleremoveDocument.length > 0) {
        const removedDocs = await Document.find({ _id: { $in: scheduleremoveDocument } }).select("fileUrl");
        const removedUrls = removedDocs.map((document) => document.fileUrl);
        currentAttempt.statusHistory.forEach((historyEntry: any) => {
          historyEntry.documents = (historyEntry.documents || []).filter(
            (document: string) => !removedUrls.includes(document)
          );
        });
        task.markModified("attempts");

        await uploadHelper.removeDocuments(
          scheduleremoveDocument,
          userId.toString(),
          UserDocumentType.SCHEDULED_TASK
        );
      }

      if (Array.isArray(scheduleDocument) && scheduleDocument.length > 0) {
        await uploadHelper.createDocuments(
          scheduleDocument,
          userId,
          UserDocumentType.SCHEDULED_TASK,
          taskId
        );
        const newUrls = scheduleDocument.map(doc => doc.path).filter(Boolean);
        eventDocuments = [...new Set([...eventDocuments, ...newUrls])] as string[];
      }

      // Persist image removals only while updating In Progress (images is the remaining list).
      if (imagesProvided && eventStatus === TaskStatus.IN_PROGRESS) {
        const previousDocuments = [
          ...new Set(
            (currentAttempt.statusHistory || []).flatMap((entry: any) =>
              Array.isArray(entry.documents) ? entry.documents : []
            )
          ),
        ];
        const keptDocuments = new Set(eventDocuments);
        const removedByPath = previousDocuments.filter(
          (document: string) => !keptDocuments.has(document)
        );

        if (removedByPath.length > 0) {
          currentAttempt.statusHistory.forEach((historyEntry: any) => {
            historyEntry.documents = (historyEntry.documents || []).filter(
              (document: string) => !removedByPath.includes(document)
            );
          });
          task.markModified("attempts");

          const removedDocs = await Document.find({
            fileUrl: { $in: removedByPath },
            user: userId,
            type: UserDocumentType.SCHEDULED_TASK,
            isDeleted: 0,
          }).select("_id");

          if (removedDocs.length > 0) {
            await uploadHelper.removeDocuments(
              removedDocs.map((document) => document._id.toString()),
              userId.toString(),
              UserDocumentType.SCHEDULED_TASK
            );
          }
        }
      }
    }

    const shouldRecordAttemptEvent =
      type === 1 ||
      type === 3 ||
      !!note?.trim() ||
      eventDocuments.length > 0 ||
      (Array.isArray(scheduleremoveDocument) && scheduleremoveDocument.length > 0) ||
      (Array.isArray(req.body.images) && (type === 2 || type === 3));

    if (shouldRecordAttemptEvent) {
      appendTaskAttemptStatus(task, eventStatus, {
        note: note?.trim() || undefined,
        documents: eventDocuments,
        replaceDocuments:
          eventStatus === TaskStatus.IN_PROGRESS &&
          (type === 2 || type === 3) &&
          Array.isArray(req.body.images),
      });
    }

    if (eventStatus === TaskStatus.COMPLETED) {
      if (!currentAttemptHasCompletionEvidence(task)) {
        return prepareErrorResponse(req, res, "task.note_and_document_required", StatusCodes.BAD_REQUEST);
      }
    }

    await task.save();

    if (type === 1 || type === 3) {
      const createdBy = task?.taskId?.createdBy?.toString();
      // Send notification ONLY to the creator of the task (Excluding IN_PROGRESS status update)
      if (createdBy && status === TaskStatus.COMPLETED) {
        await sendNotification({
          senderId: userId?.toString(),
          recipientId: createdBy,
          notificationType: NotificationType.TASK_STATUS_UPDATE,
          taskMongoId: task?._id?.toString(),
          taskStatus: status,
        });
      }
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.Task_Status_Updated");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Delete task
export const deletetask = async (req: Request, res: Response) => {
  try {
    const taskId = req.query._id as string;

    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return prepareErrorResponse(req, res, "task.Invalid_Task_Id", StatusCodes.BAD_REQUEST);
    }

    const companyId = await getCompanyId(req);
    if (!companyId) {
      return prepareErrorResponse(req, res, "company.Company_Not_Found", StatusCodes.BAD_REQUEST);
    }

    const task = await Task.findOne({ _id: taskId });
    if (!task) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    // Check task permissions: only creator can delete
    if (task.createdBy && task.createdBy.toString() !== req.user._id.toString()) {
      return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    if (task.isDeleted === 1) {
      return prepareErrorResponse(req, res, "task.Task_already_deleted", StatusCodes.BAD_REQUEST);
    }

    const assigneeId = task.userType === UserType.SITE_SUPERVISOR ? task.siteSupervisorId : task.guardId;
    const guard = await User.findOne({
      _id: assigneeId,
      companyId,
      userType: task.userType || UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        "guard.Guard_not_found_or_not_in_company",
        StatusCodes.FORBIDDEN
      );
    }

    // Check if any associated scheduled task is in progress or completed
    const activeScheduledTasks = await ScheduledTask.findOne({
      taskId: task._id,
      isDeleted: 0,
      status: { $in: [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.RESCHEDULED] }
    });

    if (activeScheduledTasks) {
      return prepareErrorResponse(req, res, "task.delete_scheduled_task_first", StatusCodes.BAD_REQUEST);
    }

    // Soft delete
    task.isDeleted = 1;
    await task.save();

    // Soft delete associated scheduled tasks
    await ScheduledTask.updateMany(
      { taskId: task._id, isDeleted: 0 },
      { $set: { isDeleted: 1 } }
    );

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.Task_deleted");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Delete scheduled task
export const deleteScheduledTask = async (req: Request, res: Response) => {
  try {
    const taskId = req.query._id as string;
    const companyId = await getCompanyId(req);

    const task: any = await ScheduledTask.findOne({
      _id: taskId,
    })
      .populate("guardId", "companyId")
      .populate("siteSupervisorId", "companyId");

    const taskCompanyId = task?.guardId?.companyId || task?.siteSupervisorId?.companyId;

    // Task not found
    if (!task || taskCompanyId?.toString() !== companyId.toString()) {
      return prepareErrorResponse(req, res, "task.Scheduled_Task_Not_found", StatusCodes.NOT_FOUND);
    }

    if (
      task.status === TaskStatus.IN_PROGRESS ||
      task.status === TaskStatus.COMPLETED ||
      task.status === TaskStatus.RESCHEDULED
    ) {
      return prepareErrorResponse(req, res, "task.cannot_delete_performed_task", StatusCodes.BAD_REQUEST);
    }

    if (hasTaskSkipReason(task)) {
      return prepareErrorResponse(req, res, "task.cannot_delete_skipped_task", StatusCodes.BAD_REQUEST);
    }

    if (task.isDeleted === 1) {
      return prepareErrorResponse(
        req,
        res,
        "task.Scheduled_Task_already_deleted",
        StatusCodes.BAD_REQUEST
      );
    }

    // Soft delete
    task.isDeleted = 1;
    await task.save();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.Scheduled_Task_deleted");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const approveScheduledTask = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType: actorUserType } = req.user as UserPayload;
    const { scheduledTaskId, isApproved } = req.body;
    const rescheduleReason = String(req.body.rescheduleReason || "").trim();
    const rescheduleDateYmd = String(req.body.rescheduleDate || "").trim();
    const isReschedule = !!rescheduleReason;
    const isCancelSkipped = req.body.cancelSkipped === true;

    const scheduledTask: any = await ScheduledTask.findOne({
      _id: scheduledTaskId,
      isDeleted: 0,
    }).populate("taskId");

    if (!scheduledTask || !scheduledTask.taskId) {
      return prepareErrorResponse(req, res, "task.Scheduled_Task_Not_found", StatusCodes.NOT_FOUND);
    }

    const isCreator = scheduledTask.taskId.createdBy.toString() === userId.toString();
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
    const currentAttempt: TaskAttempt = getCurrentTaskAttempt(scheduledTask);
    const deadlineAt = await computeScheduledTaskDeadlineAt(scheduledTask, companyId, {
      timezone: attendanceZone,
    });
    const isIncompleteOpen =
      isOpenTaskStatus(currentAttempt.status) &&
      isPastDeadline(deadlineAt) &&
      !hasTaskSkipReason(scheduledTask);
    const isSkippedPending =
      hasTaskSkipReason(scheduledTask) &&
      [TaskStatus.PENDING, TaskStatus.RESCHEDULED].includes(Number(scheduledTask.status));

    const canIncompleteSiteAction =
      isIncompleteOpen &&
      scheduledTask.userType === UserType.SITE_SUPERVISOR &&
      [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SUB_ADMIN, UserType.SITE_MANAGEMENT].includes(
        actorUserType
      );

    const canIncompleteGuardAction =
      isIncompleteOpen &&
      scheduledTask.userType === UserType.GUARD &&
      [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SUB_ADMIN,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ].includes(actorUserType);

    const canManageSkippedDay =
      isSkippedPending &&
      (actorUserType === UserType.COMPANY ||
        actorUserType === UserType.SITE_SUPERVISOR ||
        (actorUserType === UserType.SITE_MANAGEMENT && isCreator) ||
        (actorUserType === UserType.COMPANY_ROLE && isCreator) ||
        actorUserType === UserType.SUB_ADMIN);

    const canRescheduleSkippedDay =
      isSkippedPending &&
      [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SUB_ADMIN,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ].includes(actorUserType);

    if (
      !isCreator &&
      !(canIncompleteGuardAction || canIncompleteSiteAction) &&
      !(isCancelSkipped && canManageSkippedDay) &&
      !(isReschedule && canRescheduleSkippedDay)
    ) {
      return prepareErrorResponse(req, res, "task.only_creator_can_approve", StatusCodes.FORBIDDEN);
    }

    if (isCancelSkipped) {
      if (!canManageSkippedDay) {
        return prepareErrorResponse(req, res, "task.cannot_cancel_skipped_task", StatusCodes.FORBIDDEN);
      }
      scheduledTask.status = TaskStatus.CANCELED;
      appendTaskAttemptStatus(scheduledTask, TaskStatus.CANCELED, {
        note: "Skipped day canceled",
      });
      await scheduledTask.save();
      return prepareSuccessResponse(StatusCodes.OK, req, res, "task.scheduled_task_canceled");
    }

    if (isReschedule) {
      const canRescheduleCompleted =
        currentAttempt.status === TaskStatus.COMPLETED &&
        scheduledTask.isApproved === TaskApprovedStatus.PENDING &&
        isCreator;
      if (
        !canRescheduleCompleted &&
        !(canIncompleteGuardAction || canIncompleteSiteAction) &&
        !canRescheduleSkippedDay
      ) {
        return prepareErrorResponse(req, res, "task.cannot_reschedule_task", StatusCodes.BAD_REQUEST);
      }

      if (!rescheduleDateYmd) {
        return prepareErrorResponse(req, res, "task.reschedule_date_required", StatusCodes.BAD_REQUEST);
      }

      const todayKey = calendarDateKeyInZone(new Date(), attendanceZone);
      if (rescheduleDateYmd < todayKey) {
        return prepareErrorResponse(
          req,
          res,
          "task.reschedule_date_cannot_be_past",
          StatusCodes.BAD_REQUEST
        );
      }

      // Reschedule date must fall within the linked schedule (or parent task) date range
      let scheduleFromYmd: string | null = null;
      let scheduleToYmd: string | null = null;
      const linkedScheduleId = scheduledTask.scheduleId || scheduledTask.taskId?.scheduleId;
      if (linkedScheduleId) {
        const schedule = await Scheduling.findOne({
          _id: linkedScheduleId,
          isDeleted: 0,
        })
          .select("fromDate toDate")
          .lean();
        if (schedule?.fromDate && schedule?.toDate) {
          scheduleFromYmd = moment.tz(schedule.fromDate, attendanceZone).format("YYYY-MM-DD");
          scheduleToYmd = moment.tz(schedule.toDate, attendanceZone).format("YYYY-MM-DD");
        }
      } else if (scheduledTask.taskId?.startDate && scheduledTask.taskId?.endDate) {
        scheduleFromYmd = moment.tz(scheduledTask.taskId.startDate, attendanceZone).format("YYYY-MM-DD");
        scheduleToYmd = moment.tz(scheduledTask.taskId.endDate, attendanceZone).format("YYYY-MM-DD");
      }

      if (
        scheduleFromYmd &&
        scheduleToYmd &&
        (rescheduleDateYmd < scheduleFromYmd || rescheduleDateYmd > scheduleToYmd)
      ) {
        return prepareErrorResponse(
          req,
          res,
          "task.reschedule_date_outside_schedule",
          StatusCodes.BAD_REQUEST
        );
      }

      createNextTaskAttempt(scheduledTask, rescheduleReason);
      scheduledTask.rescheduledFromDate = scheduledTask.startDate;
      scheduledTask.rescheduledFromSkipReason = hasTaskSkipReason(scheduledTask)
        ? scheduledTask.skipReason
        : null;
      scheduledTask.startDate = normalizeJoinDateToStoredInstant(rescheduleDateYmd, companyAttendanceTz);
      scheduledTask.endDate = normalizeCompanyLocalDayEndToStoredInstant(
        rescheduleDateYmd,
        companyAttendanceTz
      );

      // Recompute leave/holiday/week-off for the new date (guard tasks only).
      let notifyOnReschedule = true;
      if (
        scheduledTask.userType === UserType.GUARD &&
        scheduledTask.guardId &&
        companyId
      ) {
        const flags = await getGuardTaskDayFlags(
          new mongoose.Types.ObjectId(String(scheduledTask.guardId)),
          new mongoose.Types.ObjectId(String(companyId)),
          scheduledTask.startDate,
          companyAttendanceTz
        );
        scheduledTask.skipReason = flags.skipReason;
        scheduledTask.halfDayLeave = !!flags.halfDayLeave;
        if (flags.skipReason) {
          notifyOnReschedule = false;
        }
      } else {
        scheduledTask.skipReason = null;
        scheduledTask.halfDayLeave = false;
      }

      const recipientId =
        scheduledTask.userType === UserType.SITE_SUPERVISOR
          ? scheduledTask.siteSupervisorId
          : scheduledTask.guardId;
      const alreadyCheckedInOnNewDay =
        !!recipientId &&
        notifyOnReschedule &&
        (await guardHasCheckedInOnDay(
          recipientId,
          scheduledTask.startDate,
          scheduledTask.endDate
        ));
      scheduledTask.visibleToAssignee = alreadyCheckedInOnNewDay;

      await scheduledTask.save();

      if (notifyOnReschedule && recipientId && alreadyCheckedInOnNewDay) {
        await sendNotification({
          senderId: userId,
          recipientId: recipientId,
          notificationType: NotificationType.TASK_RESCHEDULED,
          taskMongoId: scheduledTask._id,
          scheduledTaskId: scheduledTask.taskId._id,
        });
      }

      return prepareSuccessResponse(StatusCodes.OK, req, res, "task.scheduled_task_rescheduled");
    } else if (currentAttempt.status === TaskStatus.COMPLETED) {
      if (!isCreator) {
        return prepareErrorResponse(req, res, "task.only_creator_can_approve", StatusCodes.FORBIDDEN);
      }
      if (scheduledTask.isApproved !== TaskApprovedStatus.PENDING) {
        return prepareErrorResponse(
          req,
          res,
          "task.task_already_approved_rejected",
          StatusCodes.BAD_REQUEST
        );
      }
      if (isApproved === TaskApprovedStatus.APPROVED) {
        scheduledTask.isApproved = TaskApprovedStatus.APPROVED;
        scheduledTask.approvedAt = new Date();
      } else {
        return prepareErrorResponse(req, res, "task.status_invalid", StatusCodes.BAD_REQUEST);
      }
    } else {
      return prepareErrorResponse(req, res, "task.not_completed_cannot_approve", StatusCodes.BAD_REQUEST);
    }

    await scheduledTask.save();

    const recipientId =
      scheduledTask.userType === UserType.SITE_SUPERVISOR
        ? scheduledTask.siteSupervisorId
        : scheduledTask.guardId;

    if (recipientId) {
      await sendNotification({
        senderId: userId,
        recipientId: recipientId,
        notificationType: NotificationType.TASK_APPROVED,
        taskMongoId: scheduledTask._id,
        scheduledTaskId: scheduledTask.taskId._id,
      });
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.scheduled_task_approved");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};


export const updateTaskActiveStatus = async (req: Request, res: Response) => {
  try {
    const { _id: userId } = req.user as UserPayload;
    const { taskId } = req.body;

    const task = await Task.findOne({
      _id: taskId,
      isDeleted: 0,
    });

    if (!task) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    if (task.createdBy.toString() !== userId.toString()) {
      return prepareErrorResponse(req, res, "task.only_creator_can_update_status", StatusCodes.FORBIDDEN);
    }

    if (task.status === TaskActiveStatus.INACTIVE) {
      return prepareErrorResponse(req, res, "task.already_inactive", StatusCodes.BAD_REQUEST);
    }

    task.status = TaskActiveStatus.INACTIVE;
    await task.save();

    await ScheduledTask.updateMany(
      {
        taskId: task._id,
        isDeleted: 0,
        status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] },
      },
      { $set: { status: TaskStatus.CANCELED } }
    );

    return prepareSuccessResponse(StatusCodes.OK, req, res, "task.task_status_updated");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const exportTaskSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const {
      search,
      status,
      type,
      pendingApproval,
      startDate,
      endDate,
      siteId,
      siteManagementId,
      createdBy,
      guardId,
      userType,
      exportType,
    } = req.query as any;

    const exportTypeNum = Number(exportType || ExportFormat.EXCEL); // 1 for Excel, 2 for PDF

    const companyAttendanceTz = await getCompanyAttendanceTimezone(companyId);
    let matchCondition: any = { isDeleted: 0 };

    const reqUser = (req as any).user;
    if (reqUser?.userType === UserType.SITE_MANAGEMENT) {
      // Site-scoped: company-created tasks for this site, plus SM/SS-linked tasks.
      const siteIdObj = new mongoose.Types.ObjectId(reqUser.id);
      const supervisorUserIds = await getSiteSupervisorUserIdsForSite(siteIdObj, companyId);
      matchCondition.$or = [
        { siteManagementId: siteIdObj },
        ...(supervisorUserIds.length
          ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
          : []),
      ];
    } else if (reqUser?.userType === UserType.SITE_SUPERVISOR) {
      // Tasks assigned to this SS, plus employee tasks at their assigned sites.
      const ssUserId = new mongoose.Types.ObjectId(String(reqUser.id || reqUser._id));
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(ssUserId, companyId);
      matchCondition.$or = [
        { siteSupervisorId: ssUserId },
        ...(assignedSiteIds.length
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ];
    }

    const siteIdParam = siteManagementId || siteId;
    if (siteIdParam && mongoose.Types.ObjectId.isValid(String(siteIdParam))) {
      // Guard tasks store siteManagementId; SS tasks store siteSupervisorId only —
      // include supervisors assigned to the selected Site Management.
      const siteIdObj = new mongoose.Types.ObjectId(String(siteIdParam));
      const supervisorUserIds = await getSiteSupervisorUserIdsForSite(siteIdObj, companyId);
      const filterQuery = {
        $or: [
          { siteManagementId: siteIdObj },
          ...(supervisorUserIds.length
            ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
            : []),
        ],
      };

      if (matchCondition.$or) {
        matchCondition.$and = [
          { $or: matchCondition.$or },
          filterQuery
        ];
        delete matchCondition.$or;
      } else {
        matchCondition.$or = filterQuery.$or;
      }
    } else if (guardId) {
      const guardIdObj = new mongoose.Types.ObjectId(guardId);
      const filterQuery = {
        $or: [
          { guardId: guardIdObj },
          { siteSupervisorId: guardIdObj }
        ]
      };

      if (matchCondition.$or) {
        matchCondition.$and = [
          { $or: matchCondition.$or },
          filterQuery
        ];
        delete matchCondition.$or;
      } else {
        matchCondition.$or = filterQuery.$or;
      }
    }
    if (type) {
      matchCondition.type = +type;
    }
    if (userType) {
      matchCondition.userType = +userType;
    }
    if (status) {
      matchCondition.status = +status;
    }
    if (startDate && endDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      matchCondition.startDate = { $lte: filterEnd };
      matchCondition.endDate = { $gte: filterStart };
    } else if (startDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      matchCondition.endDate = { $gte: filterStart };
    } else if (endDate) {
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      matchCondition.startDate = { $lte: filterEnd };
    }

    let statsMatchExpr: any[] = [
      { $eq: ["$taskId", "$$taskId"] },
      { $eq: ["$isDeleted", 0] }
    ];

    if (startDate || endDate) {
      const tzFormat = companyAttendanceTz;

      let dateMatch: any = {};
      if (startDate) {
        const startMoment = moment.tz(startDate, tzFormat).startOf("day");
        dateMatch.$gte = startMoment.toDate();
      }
      if (endDate) {
        const endMoment = moment.tz(endDate, tzFormat).endOf("day");
        dateMatch.$lte = endMoment.toDate();
      }

      statsMatchExpr.push({
        $and: [
          { $gte: ["$startDate", dateMatch.$gte || new Date(0)] },
          { $lte: ["$startDate", dateMatch.$lte || new Date("9999-12-31")] }
        ]
      });
    }

    let sortOrder: any = -1;
    if (pendingApproval === String(TaskApprovedStatus.PENDING)) {
      statsMatchExpr.push({ $eq: ["$isApproved", TaskApprovedStatus.PENDING] });
      statsMatchExpr.push({ $eq: ["$status", TaskStatus.COMPLETED] });
    }

    const pipeline: any[] = [
      { $match: matchCondition },
      ...(pendingApproval === String(TaskApprovedStatus.PENDING) ? [
        {
          $lookup: {
            from: "scheduledtasks",
            let: { tId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$taskId", "$$tId"] },
                      { $eq: ["$status", TaskStatus.COMPLETED] },
                      { $eq: ["$isApproved", TaskApprovedStatus.PENDING] },
                      { $eq: ["$isDeleted", 0] },
                    ]
                  }
                }
              },
              { $sort: { updatedAt: -1 } },
              { $limit: 1 }
            ],
            as: "pendingApprovals"
          }
        },
        { $match: { "pendingApprovals.0": { $exists: true } } },
        { $addFields: { latestPendingDate: { $arrayElemAt: ["$pendingApprovals.updatedAt", 0] } } }
      ] : []),
      // Lookup task documents
      {
        $lookup: {
          from: "documents",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$type", UserDocumentType.TASK] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "taskDocuments",
        },
      },
      {
        $lookup: {
          from: "users",
          let: {
            assigneeId: {
              $cond: [{ $eq: ["$userType", UserType.SITE_SUPERVISOR] }, "$siteSupervisorId", "$guardId"],
            },
          },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$assigneeId"] },
              },
            },
          ],
          as: "guardInfo",
        },
      },
      { $unwind: { path: "$guardInfo", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "createdBy",
          foreignField: "_id",
          as: "creatorInfo",
        },
      },
      { $unwind: { path: "$creatorInfo", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "guardInfo.companyId": new mongoose.Types.ObjectId(companyId),
          "guardInfo.isDeleted": 0,
        },
      },
      ...(createdBy ? [{ $match: { "creatorInfo.name": { $regex: createdBy, $options: "i" } } }] : []),
      ...(search ? [{
        $match: {
          $or: [
            { title: { $regex: search, $options: "i" } },
            { "guardInfo.name": { $regex: search, $options: "i" } }
          ]
        }
      }] : []),
      {
        $lookup: {
          from: "scheduledtasks",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: statsMatchExpr
                }
              }
            },
            {
              $group: {
                _id: null,
                pending: { $sum: { $cond: [{ $in: ["$status", [TaskStatus.PENDING, TaskStatus.RESCHEDULED]] }, 1, 0] } },
                inProgress: { $sum: { $cond: [{ $eq: ["$status", TaskStatus.IN_PROGRESS] }, 1, 0] } },
                completed: { $sum: { $cond: [{ $eq: ["$status", TaskStatus.COMPLETED] }, 1, 0] } },
                cancelled: { $sum: { $cond: [{ $eq: ["$status", TaskStatus.CANCELED] }, 1, 0] } },
                approved: { $sum: { $cond: [{ $and: [{ $eq: ["$status", TaskStatus.COMPLETED] }, { $eq: ["$isApproved", TaskApprovedStatus.APPROVED] }] }, 1, 0] } },
                pendingApproval: { $sum: { $cond: [{ $and: [{ $eq: ["$status", TaskStatus.COMPLETED] }, { $eq: ["$isApproved", TaskApprovedStatus.PENDING] }] }, 1, 0] } },
                rescheduled: { $sum: { $cond: [{ $eq: ["$status", TaskStatus.RESCHEDULED] }, 1, 0] } }
              }
            }
          ],
          as: "stats"
        }
      },
      { $unwind: { path: "$stats", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          startDate: 1,
          endDate: 1,
          type: 1,
          status: 1,
          priority: 1,
          userType: 1,
          createdAt: 1,
          guard: {
            name: "$guardInfo.name",
            isActive: "$guardInfo.isActive"
          },
          createdBy: {
            name: "$creatorInfo.name"
          },
          documentsCount: { $size: "$taskDocuments" },
          pendingCount: { $ifNull: ["$stats.pending", 0] },
          inProgressCount: { $ifNull: ["$stats.inProgress", 0] },
          completedCount: { $ifNull: ["$stats.completed", 0] },
          cancelledCount: { $ifNull: ["$stats.cancelled", 0] },
          approvedCount: { $ifNull: ["$stats.approved", 0] },
          pendingApprovalCount: { $ifNull: ["$stats.pendingApproval", 0] },
          rescheduledCount: { $ifNull: ["$stats.rescheduled", 0] }
        }
      },
      { $sort: pendingApproval === String(TaskApprovedStatus.PENDING) ? { latestPendingDate: -1 } : { createdAt: sortOrder } }
    ];

    const tasks = await Task.aggregate(pipeline);
    if (!tasks || tasks.length === 0) {
      return throwError("task.no_tasks_found_to_export", StatusCodes.BAD_REQUEST);
    }

    const lng = resolveExportLanguage(req);
    const fixedT = getExportT(req, lng);
    const t = (key: string, options?: Record<string, unknown>): string =>
      String(fixedT(key, options as any));

    const formattedDateRange =
      startDate && endDate
        ? t("task.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(startDate as string).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
            to: localizeExportDigits(
              moment(endDate as string).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
          })
        : t("task.export.all_time");
    const generatedAtStr = formatTaskExportDateTime(new Date(), companyAttendanceTz, lng);
    const currentUser = (req as any).user;
    const company = await User.findById(companyId).lean();
    let companyName = company?.name || "Company System";

    if (siteIdParam) {
      const site = await User.findById(siteIdParam).lean();
      if (site) companyName = site.name;
    } else if (currentUser?.userType === UserType.SITE_SUPERVISOR || currentUser?.userType === UserType.SITE_MANAGEMENT) {
      const site = await User.findById(currentUser.id).lean();
      if (site) companyName = site.name;
    }

    const labels = buildTaskSummaryExportLabels(t, lng, tasks.length);

    if (exportTypeNum === ExportFormat.EXCEL) {
      // Excel Export
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.summaryReportTitle);

      sheet.addRow([]); // Row 1 is empty

      const companyRow = sheet.addRow([]);
      companyRow.getCell(3).value = companyName;
      companyRow.getCell(3).font = { bold: true, size: 12 };
      companyRow.getCell(3).alignment = { wrapText: false };

      const subtitleRow = sheet.addRow([]);
      subtitleRow.getCell(3).value = `${labels.summaryReportTitle} ${formattedDateRange} - ${labels.reportGeneratedOnPrefix} ${generatedAtStr}`;
      subtitleRow.getCell(3).font = { size: 10 };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      subtitleRow.getCell(17).value = labels.totalTasks;
      subtitleRow.getCell(17).font = { bold: true, size: 10 };
      subtitleRow.getCell(17).alignment = { horizontal: 'right' };

      sheet.addRow([]); // Row 4 is empty
      sheet.addRow([]); // Row 5 is empty

      const headers = [
        labels.title,
        labels.description,
        labels.priority,
        labels.type,
        labels.assigneeType,
        labels.employeeSite,
        labels.startDate,
        labels.endDate,
        labels.status,
        labels.documentsCount,
        labels.pendingTasks,
        labels.inProgressTasks,
        labels.completedTasks,
        labels.cancelledTasks,
        labels.approvedTasks,
        labels.pendingApprovalTasks,
        labels.rescheduledTasks,
      ];

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      headerRow.eachCell((cell: any) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF3F4F6' }
        };
      });

      sheet.getColumn(1).width = 25; // Title
      sheet.getColumn(2).width = 35; // Description
      sheet.getColumn(3).width = 10; // Priority
      sheet.getColumn(4).width = 10; // Type
      sheet.getColumn(5).width = 16; // Assignee Type
      sheet.getColumn(6).width = 26; // Employee / Site Supervisor
      sheet.getColumn(7).width = 12; // Start Date
      sheet.getColumn(8).width = 12; // End Date
      sheet.getColumn(9).width = 10; // Status
      sheet.getColumn(10).width = 10; // Documents
      sheet.getColumn(11).width = 10; // Pending
      sheet.getColumn(12).width = 10; // In Progress
      sheet.getColumn(13).width = 10; // Completed
      sheet.getColumn(14).width = 10; // Cancelled
      sheet.getColumn(15).width = 10; // Approved
      sheet.getColumn(16).width = 10; // Pending Approval
      sheet.getColumn(17).width = 12; // Rescheduled

      sheet.columns.forEach((column: any) => {
        column.alignment = { wrapText: true, vertical: 'top' };
      });

      companyRow.getCell(3).alignment = { wrapText: false };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      for (const task of tasks) {
        sheet.addRow([
          task.title,
          task.description || "-",
          getTaskExportPriorityLabel(task.priority, t),
          getTaskExportTypeLabel(task.type, t),
          getTaskExportAssigneeTypeLabel(task.userType, t),
          task.guard?.name || "-",
          formatTaskExportDate(task.startDate, companyAttendanceTz, lng),
          formatTaskExportDate(task.endDate, companyAttendanceTz, lng),
          getTaskExportActiveStatusLabel(task.status, t),
          localizeExportDigits(task.documentsCount, lng),
          localizeExportDigits(task.pendingCount, lng),
          localizeExportDigits(task.inProgressCount, lng),
          localizeExportDigits(task.completedCount, lng),
          localizeExportDigits(task.cancelledCount, lng),
          localizeExportDigits(task.approvedCount, lng),
          localizeExportDigits(task.pendingApprovalCount, lng),
          localizeExportDigits(task.rescheduledCount, lng),
        ]);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader("Content-Disposition", `attachment; filename="task-summary-report-${exportFileTimestamp()}.xlsx"`);
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      return res.status(StatusCodes.OK).send(buffer);
    } else {
      // PDF Export
      const transformedTasks = tasks.map((task: any) => {
        const isActive = task.status === TaskActiveStatus.ACTIVE;
        return {
          ...task,
          type: getTaskExportTypeLabel(task.type, t),
          priority: getTaskExportPriorityLabel(task.priority, t),
          assigneeType: getTaskExportAssigneeTypeLabel(task.userType, t),
          assigneeName: task.guard?.name || "-",
          status: getTaskExportActiveStatusLabel(task.status, t),
          isActive,
          startDate: formatTaskExportDate(task.startDate, companyAttendanceTz, lng),
          endDate: formatTaskExportDate(task.endDate, companyAttendanceTz, lng),
          documentsCount: localizeExportDigits(task.documentsCount, lng),
          pendingCount: localizeExportDigits(task.pendingCount, lng),
          inProgressCount: localizeExportDigits(task.inProgressCount, lng),
          completedCount: localizeExportDigits(task.completedCount, lng),
          cancelledCount: localizeExportDigits(task.cancelledCount, lng),
          approvedCount: localizeExportDigits(task.approvedCount, lng),
          pendingApprovalCount: localizeExportDigits(task.pendingApprovalCount, lng),
          rescheduledCount: localizeExportDigits(task.rescheduledCount, lng),
        };
      });

      const html = await ejs.renderFile(require("path").join(__dirname, "../../views/taskSummaryReport.ejs"), {
        tasks: transformedTasks,
        companyName,
        dateFilter: formattedDateRange,
        generatedAt: generatedAtStr,
        labels,
        isRtl: isRtlLanguage(lng),
      });
      const browser = await launchPuppeteerBrowser();
      const pdfPage = await browser.newPage();
      await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await pdfPage.pdf({ format: "A4", landscape: true, printBackground: true });
      await browser.close();
      res.setHeader("Content-Disposition", `attachment; filename="task-summary-report-${exportFileTimestamp()}.pdf"`);
      res.setHeader("Content-Type", "application/pdf");
      return res.status(200).send(Buffer.from(pdfBuffer));
    }
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Export Scheduled Task Detail (Excel or PDF)
export const exportScheduledTaskDetail = async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const taskId = req.query.taskId as string;
    const search = (req.query.search as string)?.trim();
    const type = req.query.type as string;
    const status = req.query.status as string;
    const guardId = req.query.guardId as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const isApproved = req.query.isApproved as string;
    const exportType = req.query.exportType as string;

    const exportTypeNum = Number(exportType || ExportFormat.EXCEL); // 1 for Excel, 2 for PDF

    const match: any = {
      isDeleted: 0,
    };
    if (currentUser?.userType === UserType.SITE_SUPERVISOR) {
      match.userType = UserType.GUARD;
      const siteIdObj = new mongoose.Types.ObjectId(currentUser.id);
      match.$or = [
        { siteSupervisorId: siteIdObj },
        { siteManagementId: siteIdObj }
      ];
    }
    if (taskId && mongoose.Types.ObjectId.isValid(taskId)) {
      match.taskId = new mongoose.Types.ObjectId(taskId);
    }

    if (startDate && endDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      match.startDate = { $gte: filterStart, $lte: filterEnd };
      match.endDate = { $lte: filterEnd };
    } else if (startDate) {
      match.startDate = { $gte: normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz) };
    } else if (endDate) {
      match.endDate = { $lte: normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz) };
    }
    if (type) match.type = +type;
    if (guardId && mongoose.Types.ObjectId.isValid(guardId)) match.guardId = new mongoose.Types.ObjectId(guardId);
    if (status) match.status = +status;
    if (isApproved) match.isApproved = +isApproved;

    const details = await ScheduledTask.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
      { $match: { "task.isDeleted": 0 } },
      {
        $lookup: {
          from: "users",
          let: {
            assigneeId: {
              $cond: [{ $eq: ["$userType", UserType.SITE_SUPERVISOR] }, "$siteSupervisorId", "$guardId"],
            },
          },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$assigneeId"] },
              },
            },
            { $project: { _id: 1, name: 1, companyId: 1 } },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
      { $match: { "guard.companyId": new mongoose.Types.ObjectId(companyId) } },
      ...(search ? [{
        $match: {
          $or: [
            { "task.title": { $regex: search, $options: "i" } },
            { "guard.name": { $regex: search, $options: "i" } }
          ]
        }
      }] : []),
      { $sort: { createdAt: -1, startDate: -1 } }
    ]);

    const lng = resolveExportLanguage(req);
    const fixedT = getExportT(req, lng);
    const t = (key: string, options?: Record<string, unknown>): string =>
      String(fixedT(key, options as any));

    const formattedDateRange =
      startDate && endDate
        ? t("task.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(startDate).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
            to: localizeExportDigits(
              moment(endDate).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
          })
        : t("task.export.all_time");
    const generatedAtStr = formatTaskExportDateTime(new Date(), companyAttendanceTz, lng);
    const company = await User.findById(companyId).lean();
    let companyName = company?.name || "Company System";
    if (currentUser?.userType === UserType.SITE_SUPERVISOR || currentUser?.userType === UserType.SITE_MANAGEMENT) {
      const site = await User.findById(currentUser.id).lean();
      if (site) companyName = site.name;
    }

    const labels = buildTaskDetailExportLabels(t, lng, details.length);

    if (exportTypeNum === ExportFormat.EXCEL) {
      // Excel Export
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.detailReportTitle);

      sheet.addRow([]); // Row 1 is empty

      const companyRow = sheet.addRow([]);
      companyRow.getCell(3).value = companyName;
      companyRow.getCell(3).font = { bold: true, size: 12 };
      companyRow.getCell(3).alignment = { wrapText: false };

      const subtitleRow = sheet.addRow([]);
      subtitleRow.getCell(3).value = `${labels.detailReportTitle} ${formattedDateRange} - ${labels.reportGeneratedOnPrefix} ${generatedAtStr}`;
      subtitleRow.getCell(3).font = { size: 10 };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      subtitleRow.getCell(11).value = labels.totalRecords;
      subtitleRow.getCell(11).font = { bold: true, size: 10 };
      subtitleRow.getCell(11).alignment = { horizontal: 'right' };

      sheet.addRow([]); // Row 4 is empty
      sheet.addRow([]); // Row 5 is empty

      const headers = [
        labels.title,
        labels.description,
        labels.assigneeType,
        labels.guardName,
        labels.startDate,
        labels.endDate,
        labels.status,
        labels.completedAt,
        labels.guardNotes,
        labels.photosCount,
        labels.approvalStatus,
      ];

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      headerRow.eachCell((cell: any) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF3F4F6' }
        };
      });

      sheet.getColumn(1).width = 25; // Title
      sheet.getColumn(2).width = 35; // Description
      sheet.getColumn(3).width = 16; // Assignee Type
      sheet.getColumn(4).width = 25; // Guard / Site Supervisor Name
      sheet.getColumn(5).width = 12; // Start Date
      sheet.getColumn(6).width = 12; // End Date
      sheet.getColumn(7).width = 10; // Status
      sheet.getColumn(8).width = 15; // Completed At
      sheet.getColumn(9).width = 40; // Guard Notes
      sheet.getColumn(10).width = 35; // Rescheduled Reason
      sheet.getColumn(11).width = 12; // Approval Status

      sheet.columns.forEach((column: any) => {
        column.alignment = { wrapText: true, vertical: 'top' };
      });

      companyRow.getCell(3).alignment = { wrapText: false };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      for (const d of details) {
        const guardNotesLabel =
          d.notes && d.notes.length > 0
            ? d.notes
                .map((n: any) => {
                  const noteType =
                    n.type === TaskStatus.IN_PROGRESS
                      ? ` (${labels.inProgressNotes})`
                      : n.type === TaskStatus.COMPLETED
                        ? ` (${labels.completedNotes})`
                        : "";
                  return `- ${n.text}${noteType}`;
                })
                .join("\n")
            : "-";
        const photosCount = d.images ? d.images.length : 0;
        const completedAtLabel =
          d.status === TaskStatus.COMPLETED && d.updatedAt
            ? formatTaskExportDateTime(d.updatedAt, companyAttendanceTz, lng)
            : "-";

        sheet.addRow([
          d.task?.title || "-",
          d.task?.description || "-",
          getTaskExportAssigneeTypeLabel(d.userType, t),
          d.guard?.name || "-",
          formatTaskExportDate(d.startDate, companyAttendanceTz, lng),
          formatTaskExportDate(d.endDate, companyAttendanceTz, lng),
          getTaskExportStatusWithRescheduleOrigin(d, t, companyAttendanceTz, lng),
          completedAtLabel,
          guardNotesLabel,
          localizeExportDigits(photosCount, lng),
          getTaskExportApprovalStatusLabel(d.isApproved ?? TaskApprovedStatus.PENDING, t),
        ]);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader("Content-Disposition", `attachment; filename="task-detail-report-${exportFileTimestamp()}.xlsx"`);
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      return res.status(StatusCodes.OK).send(buffer);
    } else {
      // PDF Export
      const transformedDetails = details.map((d: any) => {
        const guardNotesLabel =
          d.notes && d.notes.length > 0
            ? d.notes.map((n: any) => `- ${n.text}`).join("<br/>")
            : "-";
        const photosCount = d.images ? d.images.length : 0;
        const completedAtLabel =
          d.status === TaskStatus.COMPLETED && d.updatedAt
            ? formatTaskExportDateTime(d.updatedAt, companyAttendanceTz, lng)
            : "-";
        return {
          ...d,
          title: d.task?.title || "-",
          description: d.task?.description || "-",
          assigneeType: getTaskExportAssigneeTypeLabel(d.userType, t),
          guardName: d.guard?.name || "-",
          startDate: formatTaskExportDate(d.startDate, companyAttendanceTz, lng),
          endDate: formatTaskExportDate(d.endDate, companyAttendanceTz, lng),
          status: getTaskExportStatusWithRescheduleOrigin(d, t, companyAttendanceTz, lng),
          statusCode: d.status,
          completedAt: completedAtLabel,
          approvalStatus: getTaskExportApprovalStatusLabel(d.isApproved ?? 0, t),
          approvalStatusCode: d.isApproved ?? 0,
          photosCount: localizeExportDigits(photosCount, lng),
          guardNotes: guardNotesLabel,
        };
      });

      const html = await ejs.renderFile(require("path").join(__dirname, "../../views/taskDetailReport.ejs"), {
        details: transformedDetails,
        companyName,
        dateFilter: formattedDateRange,
        generatedAt: generatedAtStr,
        labels,
        isRtl: isRtlLanguage(lng),
      });
      const browser = await launchPuppeteerBrowser();
      const pdfPage = await browser.newPage();
      await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await pdfPage.pdf({ format: "A4", landscape: true, printBackground: true });
      await browser.close();
      res.setHeader("Content-Disposition", `attachment; filename="task-detail-report-${exportFileTimestamp()}.pdf"`);
      res.setHeader("Content-Type", "application/pdf");
      return res.status(200).send(Buffer.from(pdfBuffer));
    }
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
 * Penalties page — Task Penalties tab.
 * Lists incomplete-task penalty decisions stored on ScheduledTask (not Penalty model).
 */
export const getIncompleteTaskPenaltyList = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const search = (req.query.search as string) || "";
    const decisionRaw = req.query.decision as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const dateFieldRaw = String(req.query.dateField || "").trim().toLowerCase();
    const dateField =
      dateFieldRaw === "startdate" || dateFieldRaw === "start_date"
        ? ("startDate" as const)
        : ("decidedAt" as const);
    const assigneeUserTypeRaw = Number(req.query.assigneeUserType);
    const assigneeUserType =
      assigneeUserTypeRaw === UserType.SITE_SUPERVISOR
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;

    let decision: number | null = null;
    if (decisionRaw != null && String(decisionRaw).trim() !== "" && String(decisionRaw).toLowerCase() !== "all") {
      const n = Number(decisionRaw);
      if (
        n === IncompleteTaskPenaltyDecision.APPLIED ||
        n === IncompleteTaskPenaltyDecision.WAIVED ||
        n === IncompleteTaskPenaltyDecision.REVOKED
      ) {
        decision = n;
      }
    }

    // Resolve assignee ids for the workforce tab (Employees vs Site Supervisors).
    // Company / company-role: null → all company assignees of that userType.
    let guardIds: Array<string | mongoose.Types.ObjectId> | null = null;
    if (userType === UserType.GUARD) {
      guardIds =
        assigneeUserType === UserType.GUARD ? [userId] : [];
    } else if (userType === UserType.SITE_SUPERVISOR) {
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        // Own incomplete-task penalties (siteSupervisorId on ScheduledTask).
        guardIds = [userId];
      } else {
        const siteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
        guardIds = await getGuardUserIdsAssignedToSites(siteIds, companyId);
      }
    } else if (userType === UserType.SITE_MANAGEMENT) {
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        guardIds = await getSiteSupervisorUserIdsForSite(userId, companyId);
      } else {
        guardIds = await getGuardUserIdsAssignedToSite(userId, companyId);
      }
    }

    const { data, total } = await listIncompleteTaskPenalties({
      companyId,
      guardIds,
      page,
      limit,
      search,
      decision,
      startDate,
      endDate,
      timezone: companyAttendanceTz,
      assigneeUserType,
      dateField,
    });

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page,
      limit,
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

export const revokeIncompleteTaskPenalty = async (req: Request, res: Response) => {
  try {
    const { scheduledTaskId, revokeReason } = req.body as {
      scheduledTaskId?: string;
      revokeReason?: string | null;
    };
    const { _id: userId, userType } = req.user as UserPayload;
    const companyId: any = await getCompanyId(req);

    if (![UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }
    if (!scheduledTaskId || !mongoose.Types.ObjectId.isValid(scheduledTaskId)) {
      return prepareErrorResponse(req, res, "task.not_found", StatusCodes.BAD_REQUEST);
    }

    // ScheduledTask has no companyId field — ownership is via assignee user.
    const scheduledTask = await ScheduledTask.findOne({
      _id: scheduledTaskId,
      isDeleted: 0,
    });
    if (!scheduledTask) {
      return prepareErrorResponse(req, res, "task.not_found", StatusCodes.NOT_FOUND);
    }

    const assigneeId =
      Number(scheduledTask.userType) === UserType.SITE_SUPERVISOR
        ? scheduledTask.siteSupervisorId
        : scheduledTask.guardId;
    if (!assigneeId) {
      return prepareErrorResponse(req, res, "task.not_found", StatusCodes.NOT_FOUND);
    }
    const assignee = await User.findOne({
      _id: assigneeId,
      companyId,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    if (!assignee) {
      return prepareErrorResponse(req, res, "task.not_found", StatusCodes.NOT_FOUND);
    }

    const result = await revokeIncompleteTaskPenaltyOnTask({
      scheduledTask,
      companyId,
      decidedBy: userId,
      revokeReason,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "penalty.revoked", result);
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
  createAndUpdateTask,
  getTask,
  getTaskDetails,
  getScheduledTask,
  getScheduleTaskDetails,
  updateTask,
  deletetask,
  deleteScheduledTask,
  getActiveSchedulesForGuard,
  approveScheduledTask,
  updateTaskActiveStatus,
  exportTaskSummary,
  exportScheduledTaskDetail,
  getIncompleteTaskPenaltyList,
  revokeIncompleteTaskPenalty,
};
