import { Request, Response } from "express";
import mongoose from "mongoose";
import { Task } from "../../models/taskModel";
import { UserDocumentType } from "../../models/documentModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import uploadHelper from "../../utils/helper/uploadHelper";
import {
  findSupervisorsByCompany,
  getCompanyAttendanceTimezone,
  getCompanyId,
} from "../../utils/helper/userHelper";
import {
  calendarDateKeyInZone,
  companyLocalDayEndContainingInstant,
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import { User } from "../../models/userModel";
import { NotificationType, UserType, TaskType } from "../../utils/enum";
import moment from "moment-timezone";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { Scheduling } from "../../models/schedulingModel";
import { UserPayload } from "../../utils/interface/user";
import { sendNotification } from "../notification/notificationController";
import { createScheduledTask } from "../../cronjobs/taskScheduler";
import { checkUserPermission, isPermission } from "../../middlewares/userPermission";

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

const scheduleImmediateTaskIfNeeded = async (task: any, isUpdate = false) => {
  try {
    const today = moment().startOf("day").utc();
    const taskStartDate = moment(task.startDate).startOf("day").utc();
    const taskEndDate = moment(task.endDate).endOf("day").utc();

    const weekStart = moment(today).startOf("week").utc(); // Sunday
    const weekEnd = moment(today)
      .endOf("week")
      .set({ hour: 18, minute: 29, second: 59, millisecond: 999 })
      .utc();

    if (task.type === TaskType.WEEKLY) {
      // Check if the task falls within this week
      const isWithinCurrentWeek =
        taskStartDate.isSameOrBefore(weekEnd, "day") && taskEndDate.isSameOrAfter(weekStart, "day");

      if (isWithinCurrentWeek) {
        // Clamp effective dates within this week
        const effectiveStart = moment.max(taskStartDate, weekStart).set({
          hour: 18,
          minute: 30,
          second: 0,
          millisecond: 0,
        });

        const effectiveEnd = moment.min(taskEndDate, weekEnd).set({
          hour: 18,
          minute: 29,
          second: 59,
          millisecond: 999,
        });

        if (isUpdate) {
          const filter = {
            taskId: task._id,
            startDate: { $gte: weekStart.toDate(), $lte: weekEnd.toDate() },
            endDate: { $gte: weekStart.toDate(), $lte: weekEnd.toDate() },
            isDeleted: 0,
          };

          const update = {
            $set: {
              startDate: effectiveStart.toDate(),
              endDate: effectiveEnd.toDate(),
              type: task?.type,
              updatedAt: new Date(),
            },
          };

          const result = await ScheduledTask.updateOne(filter, update);

          if (result.matchedCount === 0) {
            // No existing scheduled task for current week, create a new one
            await createScheduledTask(task, effectiveStart.toDate(), effectiveEnd.toDate());
          }
        } else {
          // Only create if today is Sunday
          const isSunday = moment(moment().startOf("day").utc().toDate()).day() === 1;
          if (isSunday) {
            await createScheduledTask(task, effectiveStart.toDate(), effectiveEnd.toDate());
          }
        }
      }
    }

    if (task.type === TaskType.DAILY && taskStartDate.isSame(today, "day")) {
      const startTime = moment(today).set({
        hour: 18,
        minute: 30,
        second: 0,
        millisecond: 0,
      });

      const endTime = moment(today)
        .add(1, "day")
        .set({ hour: 18, minute: 29, second: 59, millisecond: 999 });

      if (isUpdate) {
        await ScheduledTask.updateOne(
          {
            taskId: task._id,
            startDate: startTime.toDate(),
            endDate: endTime.toDate(),
            isDeleted: 0,
          },
          {
            $set: {
              startDate: startTime.toDate(),
              endDate: endTime.toDate(),
              updatedAt: new Date(),
            },
          }
        );
      } else {
        await createScheduledTask(task, startTime.toDate(), endTime.toDate());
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
    guardId,
    companyId,
    isDeleted: 0,
    isCancel: 1,
    fromDate: { $lte: rangeStart },
    toDate: { $gte: rangeEnd },
  });
  return !!schedule;
};

// Create and update task
export const createAndUpdateTask = async (req: Request, res: Response) => {
  try {
    const {
      taskId,
      guardId,
      title,
      description,
      startDate,
      endDate,
      type,
      taskDocument,
      removeTaskDocument,
    } = req.body;
    const { userType, _id: loginUserID } = req.user as UserPayload;

    await checkUserPermission(loginUserID.toString(), userType, {
      [UserType.SUPERVISOR]: taskId
        ? ["task_main_list", "task_main_update"]
        : ["task_main_list", "task_main_add"],
    });

    // Get current user's company ID from token
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
    const attendanceZone = resolveAttendanceZone(companyAttendanceTz);

    const guard = await User.findOne({
      _id: guardId,
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    let task;

    if (taskId) {
      task = await Task.findOne({ _id: taskId, isDeleted: 0 });
      if (!task) {
        return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
      }
      // Update guardId if changed
      if (task.guardId.toString() !== guardId) {
        task.guardId = guardId;
      }
      const todayStartCompany = moment.tz(new Date(), attendanceZone).startOf("day").toDate();

      const rawStart = startDate?.$date ?? startDate;
      const rawEnd = endDate?.$date ?? endDate;
      const newStartDate = rawStart
        ? normalizeJoinDateToStoredInstant(rawStart, companyAttendanceTz)
        : task.startDate;
      const newEndDate = rawEnd
        ? normalizeCompanyLocalDayEndToStoredInstant(rawEnd, companyAttendanceTz)
        : task.endDate;
      // Allow endDate update if not in the past (company-local calendar)
      const todayKey = calendarDateKeyInZone(new Date(), attendanceZone);
      const newEndKey = calendarDateKeyInZone(rawEnd || task.endDate, attendanceZone);
      if (newEndKey < todayKey) {
        return prepareErrorResponse(
          req,
          res,
          "task.end_date_cannot_be_past",
          StatusCodes.BAD_REQUEST
        );
      }

      const hasSchedule = await guardHasActiveSchedule(
        guardId,
        companyId,
        newStartDate,
        newEndDate
      );
      if (!hasSchedule) {
        return prepareErrorResponse(
          req,
          res,
          "task.Guard_schedule_required",
          StatusCodes.BAD_REQUEST
        );
      }

      // Only allow startDate update if existing startDate is today or future
      const existingStartDate = normalizeJoinDateToStoredInstant(task.startDate, companyAttendanceTz);
      const existingEndDate = companyLocalDayEndContainingInstant(task.endDate, companyAttendanceTz);

      if (existingStartDate.getTime() >= todayStartCompany.getTime() && newStartDate.getTime() >= todayStartCompany.getTime()) {
        task.startDate = newStartDate;
      }

      // Always update valid endDate
      if (existingEndDate.getTime() >= todayStartCompany.getTime() && newEndDate.getTime() >= todayStartCompany.getTime()) {
        task.endDate = newEndDate;
      }

      // Other field updates
      task.title = title;
      task.description = description;
      task.type = type;

      await task.save();

      // Schedule immediately if needed after update
      await scheduleImmediateTaskIfNeeded(task, true);

      if (Array.isArray(removeTaskDocument) && removeTaskDocument.length > 0) {
        await uploadHelper.removeDocuments(
          removeTaskDocument,
          req.user._id.toString(),
          UserDocumentType.TASK
        );
      }
    } else {
      // Prevent duplicate task: same guard, overlapping date, same title
      const normalizedTitle = title.trim().toLowerCase();

      const rangeStart = normalizeJoinDateToStoredInstant(
        startDate?.$date ?? startDate,
        companyAttendanceTz
      );
      const rangeEnd = normalizeCompanyLocalDayEndToStoredInstant(
        endDate?.$date ?? endDate,
        companyAttendanceTz
      );
      const hasSchedule = await guardHasActiveSchedule(
        guardId,
        companyId,
        rangeStart,
        rangeEnd
      );
      if (!hasSchedule) {
        return prepareErrorResponse(
          req,
          res,
          "task.Guard_schedule_required",
          StatusCodes.BAD_REQUEST
        );
      }
      const existingTask = await Task.findOne({
        guardId,
        isDeleted: 0,
        title: new RegExp(`^${normalizedTitle}$`, "i"), // case-insensitive match
        startDate: { $lte: rangeEnd },
        endDate: { $gte: rangeStart },
      });

      if (existingTask) {
        return prepareErrorResponse(
          req,
          res,
          "task.Task_already_exists_for_guard_in_same_timeframe",
          StatusCodes.CONFLICT
        );
      }
      // Creating new task — assume dates are validated on front-end
      task = await Task.create({
        guardId,
        title,
        description,
        startDate: rangeStart,
        endDate: rangeEnd,
        type,
        isDeleted: 0,
      });

      // Schedule immediately if needed for new task
      await scheduleImmediateTaskIfNeeded(task);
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
    const type = req.query.type as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));

    const matchStage: any = {
      isDeleted: 0,
    };

    if (guardId) {
      matchStage.guardId = new mongoose.Types.ObjectId(guardId);
    }
    if (type) {
      matchStage.type = +type;
    }
    if (startDate || endDate) {
      matchStage.startDate = {};
      if (startDate) {
        matchStage.startDate.$gte = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      }
      if (endDate) {
        matchStage.startDate.$lte = normalizeCompanyLocalDayEndToStoredInstant(
          endDate,
          companyAttendanceTz
        );
      }
    }

    const pipeline: any = [
      { $match: matchStage },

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

      // Lookup guard info (based on task.guardId)
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guardInfo",
        },
      },
      { $unwind: { path: "$guardInfo", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          "guardInfo.companyId": new mongoose.Types.ObjectId(companyId),
          "guardInfo.isDeleted": 0,
        },
      },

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

      // Group by task to ensure uniqueness
      {
        $group: {
          _id: "$_id",
          title: { $first: "$title" },
          description: { $first: "$description" },
          startDate: { $first: "$startDate" },
          endDate: { $first: "$endDate" },
          type: { $first: "$type" },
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
          taskDocuments: { $first: "$taskDocuments" },
        },
      },

      {
        $facet: {
          data: [
            { $sort: { startDate: sortOrder } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                createdAt: 1,
                guard: 1,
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
    const tasks = result[0]?.data || [];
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

    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return prepareErrorResponse(req, res, "task.Invalid_Task_Id", StatusCodes.BAD_REQUEST);
    }
    const match: any = {
      taskId: new mongoose.Types.ObjectId(taskId),
      isDeleted: 0,
    };

    if (startDate || endDate) {
      match.startDate = {};
      if (startDate) {
        match.startDate.$gte = normalizeJoinDateToStoredInstant(startDate, companyAttendanceTz);
      }
      if (endDate) {
        match.startDate.$lte = normalizeCompanyLocalDayEndToStoredInstant(endDate, companyAttendanceTz);
      }
    }
    if (type) {
      match.type = +type;
    }
    if (guardId) {
      match.guardId = new mongoose.Types.ObjectId(guardId);
    }
    if (status) {
      match.status = +status;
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
          localField: "guardId",
          foreignField: "_id",
          pipeline: [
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
          note: 1,
          status: 1,
          guard: 1,
          task: 1,
          scheduledTaskDocuments: 1,
        },
      },
      {
        $facet: {
          data: [
            { $sort: { startDate: -1, endDate: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);
    if (!result[0]?.data) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }
    return await preparePaginationResponse(StatusCodes.OK, req, res, result[0]?.data || [], {
      total: result[0]?.total[0]?.count || 0,
      page: page || 1,
      limit: limit || result[0]?.total[0]?.count || 0,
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

    const companyId: any = await getCompanyId(req);
    const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));

    const match: any = {
      isDeleted: 0,
    };

    if (userType === UserType.SITES) {
      const activeSchedules = await Scheduling.find({
        siteId: userId,
        isDeleted: 0,
        isCancel: 1,
      }).lean();
      const guardDateConditions = activeSchedules
        .filter((s) => s.guardId && s.fromDate && s.toDate)
        .map((s) => ({
          guardId: s.guardId,
          $and: [
            {
              startDate: {
                $gte: normalizeJoinDateToStoredInstant(s.fromDate, companyAttendanceTz),
              },
            },
            {
              endDate: {
                $lte: normalizeCompanyLocalDayEndToStoredInstant(s.toDate, companyAttendanceTz),
              },
            },
          ],
        }));
      if (guardDateConditions.length > 0) {
        match.$or = guardDateConditions;
      } else {
        return preparePaginationResponse(StatusCodes.OK, req, res, [], {
          total: 0,
          page: page || 1,
          limit: limit || 0,
        });
      }
    } else if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(userId);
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
    if (status) {
      match.status = +status;
    }
    if (type) {
      match.type = +type;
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
              $project: {
                _id: 1,
                title: 1,
                description: 1,
                startDate: 1,
                endDate: 1,
                type: 1,
                isDeleted: 1,
                // taskDocuments: 1,
              },
            },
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
          localField: "guardId",
          foreignField: "_id",
          pipeline: [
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
        $sort: {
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
          note: 1,
          status: 1,
          guard: 1,
          task: 1,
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
              },
            },
          },
        },
      },
      {
        $facet: {
          data: [
            { $sort: { startDate: -1, endDate: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    return preparePaginationResponse(StatusCodes.OK, req, res, tasks[0]?.data || [], {
      total: tasks[0]?.total[0]?.count || 0,
      page: page || 1,
      limit: limit || tasks[0]?.total[0]?.count || 0,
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
    const { _id: userId } = req.user as UserPayload;
    const { taskId, type, note, status, scheduleDocument, scheduleremoveDocument } = req.body;
    const task: any = await ScheduledTask.findOne({
      _id: taskId,
      isDeleted: 0,
      guardId: userId,
    })
      .populate({ path: "guardId", select: "companyId name" })
      .populate({ path: "taskId" });

    if (!task) {
      return prepareErrorResponse(req, res, "task.Task_Not_found", StatusCodes.NOT_FOUND);
    }

    if (type === 1) {
      task.status = status;
      const companyId = task?.guardId?.companyId?.toString();
      const taskTitle = task?.taskId?.title;
      const taskMongoId = task?._id?.toString();
      // send to company
      if (companyId) {
        await sendNotification({
          senderId: userId?.toString(),
          recipientId: companyId,
          notificationType: NotificationType.TASK_STATUS_UPDATE,
          taskMongoId,
          taskStatus: status,
        });
      }

      // send notification to supervisor
      const supervisors = await findSupervisorsByCompany(companyId);

      if (supervisors.length > 0) {
        for (const supervisor of supervisors) {
          const isUserPermission = await isPermission(
            supervisor?._id.toString(),
            UserType.SUPERVISOR,
            { [UserType.SUPERVISOR]: ["task_scheduled_list"] }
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
      // send to sites
      const activeSchedules = await Scheduling.findOne({
        guardId: userId,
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
          recipientId: activeSchedules?.siteId?.toString(),
          notificationType: NotificationType.TASK_STATUS_UPDATE,
          taskMongoId,
          taskStatus: status,
        });
      }
    } else if (type === 2) {
      task.note = note;

      if (Array.isArray(scheduleremoveDocument) && scheduleremoveDocument.length > 0) {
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
      }
    }

    await task.save();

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

    if (task.isDeleted === 1) {
      return prepareErrorResponse(req, res, "task.Task_already_deleted", StatusCodes.BAD_REQUEST);
    }

    const guard = await User.findOne({
      _id: task.guardId,
      companyId,
      userType: UserType.GUARD,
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

    // Soft delete
    task.isDeleted = 1;
    await task.save();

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
    }).populate("guardId", "companyId");

    // Task not found
    if (!task || task.guardId?.companyId?.toString() !== companyId.toString()) {
      return prepareErrorResponse(req, res, "task.Scheduled_Task_Not_found", StatusCodes.NOT_FOUND);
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

export default {
  createAndUpdateTask,
  getTask,
  getTaskDetails,
  getScheduledTask,
  updateTask,
  deletetask,
  deleteScheduledTask,
};
