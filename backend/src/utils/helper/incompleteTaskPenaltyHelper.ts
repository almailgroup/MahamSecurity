import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { Salary } from "../../models/salaryModel";
import { IncompleteTaskPenaltyDecision, TaskStatus, UserType } from "../enum";
import { getCompanyAttendanceTimezone } from "./userHelper";
import {
  attachDeadlineAtToScheduledTasks,
  computeScheduledTaskDeadlineAt,
  isOpenTaskStatus,
  isPastDeadline,
} from "./taskDeadlineHelper";
import { hasTaskSkipReason } from "./taskSkipReasonHelper";
import {
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "./attendanceDateHelper";
import { assertPenaltyAmountWithinSalaryLimit } from "./penaltySalaryLimitHelper";

const OPEN_STATUSES = [
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
  TaskStatus.RESCHEDULED,
];

export function hasIncompletePenaltyDecision(task: {
  incompletePenaltyDecision?: number | null;
}): boolean {
  const decision = Number(task?.incompletePenaltyDecision);
  return (
    decision === IncompleteTaskPenaltyDecision.APPLIED ||
    decision === IncompleteTaskPenaltyDecision.WAIVED ||
    decision === IncompleteTaskPenaltyDecision.REVOKED
  );
}

export async function isSalaryReleasedForTaskDate(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  taskDate: Date | string,
  timezone?: string
): Promise<boolean> {
  const zone =
    timezone ||
    (await getCompanyAttendanceTimezone(String(companyId))) ||
    "UTC";
  const local = moment.tz(taskDate, resolveAttendanceZone(zone));
  const month = local.month() + 1;
  const year = local.year();

  const salary = await Salary.findOne({
    assigneeId: guardId,
    company: companyId,
    month,
    year,
    isDeleted: 0,
    isSalaryGiven: true,
  })
    .select("_id")
    .lean();

  return !!salary;
}

export async function findIncompleteGuardTasksForMonth(options: {
  companyId: string | mongoose.Types.ObjectId;
  guardIds: Array<string | mongoose.Types.ObjectId>;
  month: number;
  year: number;
  undecidedOnly?: boolean;
}): Promise<any[]> {
  const { companyId, guardIds, month, year, undecidedOnly = true } = options;
  if (!guardIds?.length) return [];

  const timezone =
    (await getCompanyAttendanceTimezone(String(companyId))) || "UTC";
  const zone = resolveAttendanceZone(timezone);
  const monthStartYmd = moment
    .tz({ year, month: month - 1, day: 1 }, zone)
    .format("YYYY-MM-DD");
  const monthEndYmd = moment
    .tz({ year, month: month - 1, day: 1 }, zone)
    .endOf("month")
    .format("YYYY-MM-DD");

  const assigneeObjectIds = guardIds.map(
    (id) => new mongoose.Types.ObjectId(String(id))
  );
  const andClauses: any[] = [
    {
      $or: [
        { guardId: { $in: assigneeObjectIds } },
        { siteSupervisorId: { $in: assigneeObjectIds } },
      ],
    },
    // Leave / holiday / week-off rows are company records only — never incomplete.
    {
      $or: [{ skipReason: null }, { skipReason: { $exists: false } }],
    },
  ];
  if (undecidedOnly) {
    andClauses.push({
      $or: [
        { incompletePenaltyDecision: null },
        { incompletePenaltyDecision: { $exists: false } },
      ],
    });
  }

  const match: any = {
    isDeleted: 0,
    // Incomplete-task penalties apply to Employees and Site Supervisors.
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    status: { $in: OPEN_STATUSES },
    startDate: {
      $gte: normalizeJoinDateToStoredInstant(monthStartYmd, timezone),
      $lte: normalizeCompanyLocalDayEndToStoredInstant(monthEndYmd, timezone),
    },
    $and: andClauses,
  };

  const rows = await ScheduledTask.find(match)
    .populate("taskId", "title createdBy")
    .populate("guardId", "name email")
    .populate("siteSupervisorId", "name email")
    .lean();

  const withDeadline = await attachDeadlineAtToScheduledTasks(rows, companyId);
  const now = new Date();
  const incomplete = withDeadline.filter(
    (row) => isOpenTaskStatus(row.status) && isPastDeadline(row.deadlineAt, now)
  );

  return incomplete.map((row: any) => {
    const isSs = Number(row.userType) === UserType.SITE_SUPERVISOR;
    const assignee = isSs ? row.siteSupervisorId : row.guardId;
    return {
      _id: row._id,
      startDate: row.startDate,
      endDate: row.endDate,
      deadlineAt: row.deadlineAt,
      status: row.status,
      userType: row.userType,
      incompletePenaltyDecision: row.incompletePenaltyDecision ?? null,
      incompletePenaltyAmount: row.incompletePenaltyAmount ?? null,
      incompletePenaltyComments: row.incompletePenaltyComments ?? null,
      guardId: assignee?._id || assignee || row.guardId?._id || row.guardId,
      guardName: assignee?.name || row.guardId?.name || "",
      taskTitle: row.taskId?.title || "",
      taskId: row.taskId?._id || row.taskId,
    };
  });
}

export async function assertCanApplyIncompleteTaskPenalty(options: {
  scheduledTask: any;
  companyId: string | mongoose.Types.ObjectId;
  timezone?: string;
}): Promise<void> {
  const { scheduledTask, companyId } = options;
  if (!scheduledTask) {
    const err = new Error("task.Scheduled_Task_Not_found");
    (err as any).statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }
  const assigneeType = Number(scheduledTask.userType);
  if (
    assigneeType !== UserType.GUARD &&
    assigneeType !== UserType.SITE_SUPERVISOR
  ) {
    const err = new Error("penalty.only_guard_incomplete_task");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
  if (hasTaskSkipReason(scheduledTask)) {
    const err = new Error("penalty.task_not_incomplete");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
  if (hasIncompletePenaltyDecision(scheduledTask)) {
    const err = new Error("penalty.already_decided_for_task");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
  if (!isOpenTaskStatus(scheduledTask.status)) {
    const err = new Error("penalty.task_not_incomplete");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const timezone =
    options.timezone ||
    (await getCompanyAttendanceTimezone(String(companyId))) ||
    "UTC";
  const deadlineAt = await computeScheduledTaskDeadlineAt(scheduledTask, companyId, {
    timezone,
  });
  const isRescheduled = Number(scheduledTask.status) === TaskStatus.RESCHEDULED;
  // Incomplete (past deadline) or rescheduled tasks can receive a one-time penalty decision
  if (!isPastDeadline(deadlineAt) && !isRescheduled) {
    const err = new Error("penalty.task_not_incomplete");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const guardId =
    Number(scheduledTask.userType) === UserType.SITE_SUPERVISOR
      ? scheduledTask.siteSupervisorId?._id || scheduledTask.siteSupervisorId
      : scheduledTask.guardId?._id || scheduledTask.guardId;
  const released = await isSalaryReleasedForTaskDate(
    guardId,
    companyId,
    scheduledTask.startDate || scheduledTask.endDate,
    timezone
  );
  if (released) {
    const err = new Error("penalty.cannot_review_released_salary");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }
}

export async function markScheduledTaskPenaltyApplied(options: {
  scheduledTaskId: string | mongoose.Types.ObjectId;
  amount: number;
  decidedBy: string | mongoose.Types.ObjectId;
  comments?: string | null;
}): Promise<void> {
  await ScheduledTask.updateOne(
    { _id: options.scheduledTaskId, isDeleted: 0 },
    {
      $set: {
        incompletePenaltyDecision: IncompleteTaskPenaltyDecision.APPLIED,
        incompletePenaltyAmount: Number(options.amount),
        incompletePenaltyComments: options.comments?.trim() || null,
        incompletePenaltyDecidedAt: new Date(),
        incompletePenaltyDecidedBy: options.decidedBy,
      },
      $unset: { incompletePenaltyId: 1 },
    }
  );
}

export async function markScheduledTaskPenaltyWaived(options: {
  scheduledTaskId: string | mongoose.Types.ObjectId;
  decidedBy: string | mongoose.Types.ObjectId;
}): Promise<void> {
  await ScheduledTask.updateOne(
    { _id: options.scheduledTaskId, isDeleted: 0 },
    {
      $set: {
        incompletePenaltyDecision: IncompleteTaskPenaltyDecision.WAIVED,
        incompletePenaltyAmount: 0,
        incompletePenaltyComments: null,
        incompletePenaltyDecidedAt: new Date(),
        incompletePenaltyDecidedBy: options.decidedBy,
      },
      $unset: { incompletePenaltyId: 1 },
    }
  );
}

/**
 * Apply incomplete-task penalty on the ScheduledTask only (never creates a Penalty-module row).
 * Also adds the amount to the draft salary.penaltyDeductions for that month.
 */
export async function applyIncompleteTaskPenaltyOnTask(options: {
  scheduledTask: any;
  companyId: string | mongoose.Types.ObjectId;
  decidedBy: string | mongoose.Types.ObjectId;
  amount: number;
  comments?: string | null;
  timezone?: string;
  month?: number;
  year?: number;
}): Promise<{
  scheduledTaskId: string;
  amount: number;
  month: number;
  year: number;
}> {
  const {
    scheduledTask,
    companyId,
    decidedBy,
    amount,
    comments,
  } = options;
  const timezone =
    options.timezone ||
    (await getCompanyAttendanceTimezone(String(companyId))) ||
    "UTC";

  await assertCanApplyIncompleteTaskPenalty({
    scheduledTask,
    companyId,
    timezone,
  });

  const guardId = String(
    Number(scheduledTask.userType) === UserType.SITE_SUPERVISOR
      ? scheduledTask.siteSupervisorId?._id || scheduledTask.siteSupervisorId
      : scheduledTask.guardId?._id || scheduledTask.guardId
  );
  const penaltyDate = normalizeJoinDateToStoredInstant(
    moment(scheduledTask.startDate || scheduledTask.endDate).format("YYYY-MM-DD"),
    timezone
  );

  await assertPenaltyAmountWithinSalaryLimit(
    guardId,
    String(companyId),
    penaltyDate,
    Number(amount)
  );

  const zone = resolveAttendanceZone(timezone);
  const local = moment.tz(penaltyDate, zone);
  const month = options.month ?? local.month() + 1;
  const year = options.year ?? local.year();

  let salary = await Salary.findOne({
    assigneeId: guardId,
    company: companyId,
    month,
    year,
    isDeleted: 0,
  });

  if (salary?.isSalaryGiven) {
    const err = new Error("penalty.cannot_review_released_salary");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (!salary) {
    salary = await Salary.create({
      assigneeId: guardId,
      company: companyId,
      month,
      year,
      penaltyDeductions: Number(amount),
      isPenaltyUpdate: true,
      isSalaryGiven: false,
    });
  } else {
    salary.penaltyDeductions = Number(
      ((salary.penaltyDeductions ?? 0) + Number(amount)).toFixed(2)
    );
    salary.isPenaltyUpdate = true;
    await salary.save();
  }

  await markScheduledTaskPenaltyApplied({
    scheduledTaskId: String(scheduledTask._id),
    amount: Number(amount),
    decidedBy: String(decidedBy),
    comments,
  });

  return {
    scheduledTaskId: String(scheduledTask._id),
    amount: Number(amount),
    month,
    year,
  };
}

/** Undo an APPLIED incomplete-task penalty (salary reverse + mark REVOKED). */
export async function revokeIncompleteTaskPenaltyOnTask(options: {
  scheduledTask: any;
  companyId: string | mongoose.Types.ObjectId;
  decidedBy: string | mongoose.Types.ObjectId;
  revokeReason?: string | null;
  timezone?: string;
}): Promise<{ scheduledTaskId: string; amount: number }> {
  const { scheduledTask, companyId, decidedBy, revokeReason } = options;
  const decision = Number(scheduledTask.incompletePenaltyDecision);
  if (decision !== IncompleteTaskPenaltyDecision.APPLIED) {
    const err = new Error("penalty.only_applied_task_can_revoke");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  const amount = Number(scheduledTask.incompletePenaltyAmount ?? 0);
  const timezone =
    options.timezone ||
    (await getCompanyAttendanceTimezone(String(companyId))) ||
    "UTC";
  const zone = resolveAttendanceZone(timezone);
  const local = moment.tz(scheduledTask.startDate || scheduledTask.endDate, zone);
  const month = local.month() + 1;
  const year = local.year();
  const guardId = String(
    Number(scheduledTask.userType) === UserType.SITE_SUPERVISOR
      ? scheduledTask.siteSupervisorId?._id || scheduledTask.siteSupervisorId
      : scheduledTask.guardId?._id || scheduledTask.guardId
  );

  const salary = await Salary.findOne({
    assigneeId: guardId,
    company: companyId,
    month,
    year,
    isDeleted: 0,
  });

  if (salary?.isSalaryGiven) {
    const err = new Error("penalty.cannot_revoke_released_salary");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (salary && amount > 0) {
    salary.penaltyDeductions = Number(
      Math.max(0, (salary.penaltyDeductions ?? 0) - amount).toFixed(2)
    );
    salary.isPenaltyUpdate = true;
    await salary.save();
  }

  await ScheduledTask.updateOne(
    { _id: scheduledTask._id, isDeleted: 0 },
    {
      $set: {
        incompletePenaltyDecision: IncompleteTaskPenaltyDecision.REVOKED,
        incompletePenaltyComments: revokeReason?.trim() || scheduledTask.incompletePenaltyComments || null,
        incompletePenaltyDecidedAt: new Date(),
        incompletePenaltyDecidedBy: decidedBy,
      },
    }
  );

  return { scheduledTaskId: String(scheduledTask._id), amount };
}

/** Enrich list rows with salary-release / decision lock flags (task fields only). */
export async function attachIncompletePenaltyLockMeta(
  tasks: any[],
  companyId: string | mongoose.Types.ObjectId
): Promise<any[]> {
  if (!Array.isArray(tasks) || tasks.length === 0) return tasks || [];

  const timezone =
    (await getCompanyAttendanceTimezone(String(companyId))) || "UTC";
  const zone = resolveAttendanceZone(timezone);

  const guardMonthKeys = new Map<string, { guardId: string; month: number; year: number }>();

  for (const task of tasks) {
    const assigneeType = Number(task.userType);
    if (
      assigneeType !== UserType.GUARD &&
      assigneeType !== UserType.SITE_SUPERVISOR
    ) {
      continue;
    }
    const guardId = String(
      assigneeType === UserType.SITE_SUPERVISOR
        ? task.siteSupervisorId?._id ||
            task.siteSupervisorId ||
            task.guard?._id ||
            task.guardId ||
            ""
        : task.guard?._id || task.guardId || ""
    );
    if (!guardId || !task.startDate) continue;
    const local = moment.tz(task.startDate, zone);
    const month = local.month() + 1;
    const year = local.year();
    guardMonthKeys.set(`${guardId}:${month}:${year}`, { guardId, month, year });
  }

  const releasedSet = new Set<string>();
  await Promise.all(
    [...guardMonthKeys.values()].map(async ({ guardId, month, year }) => {
      const salary = await Salary.findOne({
        assigneeId: guardId,
        company: companyId,
        month,
        year,
        isDeleted: 0,
        isSalaryGiven: true,
      })
        .select("_id")
        .lean();
      if (salary) releasedSet.add(`${guardId}:${month}:${year}`);
    })
  );

  return tasks.map((task) => {
    const decided = hasIncompletePenaltyDecision(task);
    let isSalaryReleasedForTaskMonth = false;
    const assigneeType = Number(task.userType);
    if (
      (assigneeType === UserType.GUARD ||
        assigneeType === UserType.SITE_SUPERVISOR) &&
      task.startDate
    ) {
      const guardId = String(
        assigneeType === UserType.SITE_SUPERVISOR
          ? task.siteSupervisorId?._id ||
              task.siteSupervisorId ||
              task.guard?._id ||
              task.guardId ||
              ""
          : task.guard?._id || task.guardId || ""
      );
      const local = moment.tz(task.startDate, zone);
      const key = `${guardId}:${local.month() + 1}:${local.year()}`;
      isSalaryReleasedForTaskMonth = releasedSet.has(key);
    }
    return {
      ...task,
      incompletePenaltyDecision: task.incompletePenaltyDecision ?? null,
      incompletePenaltyAmount: task.incompletePenaltyAmount ?? null,
      incompletePenaltyComments: task.incompletePenaltyComments ?? null,
      incompletePenaltyDecidedAt: task.incompletePenaltyDecidedAt ?? null,
      isIncompletePenaltyLocked: decided || isSalaryReleasedForTaskMonth,
      isSalaryReleasedForTaskMonth,
      hasTaskLinkedPenalty:
        decided &&
        Number(task.incompletePenaltyDecision) === IncompleteTaskPenaltyDecision.APPLIED,
    };
  });
}

/**
 * Paginated list of incomplete-task penalties stored on ScheduledTask
 * (never from the Penalty module). Used by the Penalties page "Task Penalties" tab.
 */
export async function listIncompleteTaskPenalties(options: {
  companyId: string | mongoose.Types.ObjectId;
  guardIds?: Array<string | mongoose.Types.ObjectId> | null;
  page?: number;
  limit?: number;
  search?: string;
  decision?: number | null;
  startDate?: string;
  endDate?: string;
  timezone?: string;
  /** UserType.GUARD or UserType.SITE_SUPERVISOR — defaults to GUARD. */
  assigneeUserType?: number | null;
  /**
   * Which date the startDate/endDate filter applies to.
   * - decidedAt (default): incompletePenaltyDecidedAt (Task Penalties page)
   * - startDate: task startDate (payroll month / salary period)
   */
  dateField?: "decidedAt" | "startDate" | null;
}): Promise<{ data: any[]; total: number }> {
  const {
    companyId,
    guardIds,
    page = 1,
    limit = 10,
    search,
    decision,
    startDate,
    endDate,
  } = options;
  const timezone =
    options.timezone ||
    (await getCompanyAttendanceTimezone(String(companyId))) ||
    "UTC";

  const assigneeUserType =
    Number(options.assigneeUserType) === UserType.SITE_SUPERVISOR
      ? UserType.SITE_SUPERVISOR
      : UserType.GUARD;
  const isSiteSupervisorAssignee = assigneeUserType === UserType.SITE_SUPERVISOR;
  const filterByTaskStartDate = options.dateField === "startDate";

  const match: any = {
    isDeleted: 0,
    userType: assigneeUserType,
    incompletePenaltyDecision: {
      $in:
        decision != null && !Number.isNaN(Number(decision))
          ? [Number(decision)]
          : [
              IncompleteTaskPenaltyDecision.APPLIED,
              IncompleteTaskPenaltyDecision.WAIVED,
              IncompleteTaskPenaltyDecision.REVOKED,
            ],
    },
  };

  if (guardIds && guardIds.length > 0) {
    const ids = guardIds.map((id) => new mongoose.Types.ObjectId(String(id)));
    // Employees use guardId; site supervisors use siteSupervisorId.
    if (isSiteSupervisorAssignee) {
      match.siteSupervisorId = { $in: ids };
    } else {
      match.guardId = { $in: ids };
    }
  } else if (guardIds && guardIds.length === 0) {
    return { data: [], total: 0 };
  }

  if (startDate || endDate) {
    const dateQuery: any = {};
    if (startDate) {
      dateQuery.$gte = normalizeJoinDateToStoredInstant(startDate, timezone);
    }
    if (endDate) {
      dateQuery.$lte = normalizeCompanyLocalDayEndToStoredInstant(endDate, timezone);
    }
    if (filterByTaskStartDate) {
      match.startDate = dateQuery;
    } else {
      match.incompletePenaltyDecidedAt = dateQuery;
    }
  }

  const pipeline: any[] = [
    { $match: match },
    {
      $lookup: {
        from: "users",
        let: {
          assigneeId: {
            $cond: [
              { $eq: ["$userType", UserType.SITE_SUPERVISOR] },
              "$siteSupervisorId",
              "$guardId",
            ],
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
              companyId: 1,
              userType: 1,
            },
          },
        ],
        as: "guard",
      },
    },
    { $unwind: { path: "$guard", preserveNullAndEmptyArrays: false } },
    {
      $match: {
        "guard.companyId": new mongoose.Types.ObjectId(String(companyId)),
        // Belt-and-suspenders: assignee profile must match the workforce tab.
        "guard.userType": assigneeUserType,
      },
    },
    {
      $lookup: {
        from: "tasks",
        localField: "taskId",
        foreignField: "_id",
        as: "task",
        pipeline: [{ $project: { _id: 1, title: 1 } }],
      },
    },
    { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "incompletePenaltyDecidedBy",
        foreignField: "_id",
        as: "decidedByUser",
        pipeline: [{ $project: { _id: 1, name: 1 } }],
      },
    },
    {
      $addFields: {
        decidedBy: { $arrayElemAt: ["$decidedByUser", 0] },
      },
    },
  ];

  if (search?.trim()) {
    const regex = { $regex: search.trim(), $options: "i" };
    pipeline.push({
      $match: {
        $or: [{ "guard.name": regex }, { "task.title": regex }, { incompletePenaltyComments: regex }],
      },
    });
  }

  pipeline.push({
    $facet: {
      data: [
        { $sort: { incompletePenaltyDecidedAt: -1, createdAt: -1 } },
        { $skip: (Math.max(page, 1) - 1) * Math.max(limit, 1) },
        { $limit: Math.max(limit, 1) },
        {
          $project: {
            _id: 1,
            startDate: 1,
            endDate: 1,
            status: 1,
            incompletePenaltyDecision: 1,
            incompletePenaltyAmount: 1,
            incompletePenaltyComments: 1,
            incompletePenaltyDecidedAt: 1,
            guard: { _id: 1, name: 1 },
            task: { _id: 1, title: 1 },
            decidedBy: { _id: 1, name: 1 },
            createdAt: 1,
          },
        },
      ],
      total: [{ $count: "count" }],
    },
  });

  const result = await ScheduledTask.aggregate(pipeline);
  return {
    data: result[0]?.data || [],
    total: result[0]?.total?.[0]?.count || 0,
  };
}
