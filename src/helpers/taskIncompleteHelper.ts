import { TaskSkipReason, TaskStatus, UserType } from "@/actions/clientCommon";

export const TASK_INCOMPLETE_FILTER = "incomplete";

const OPEN_STATUSES = new Set<number>([
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
  TaskStatus.RESCHEDULED,
]);

export type IncompleteViewerContext = {
  viewerUserType?: number | null;
};

/**
 * Incomplete is a display-only overlay for management roles (never stored in DB).
 * Guards never see Incomplete. Company / supervisor / sub-admin / site can.
 * Site-task Incomplete actions (reschedule / new task) stay company/supervisor-only;
 * penalty stays guard-task-only — gated in the can* helpers below.
 */
export function canViewIncompleteStatus(
  viewerUserType?: number | null,
  _taskUserType?: number | null
): boolean {
  const viewer = Number(viewerUserType);
  if (!viewer || Number.isNaN(viewer)) return false;
  if (viewer === UserType.GUARD) return false;
  return (
    viewer === UserType.COMPANY ||
    viewer === UserType.COMPANY_ROLE ||
    viewer === UserType.SUB_ADMIN ||
    viewer === UserType.SITE_MANAGEMENT
  );
}

export function isOpenScheduledTaskStatus(status?: number | null): boolean {
  return status != null && OPEN_STATUSES.has(Number(status));
}

export function isPastTaskDeadline(
  deadlineAt?: string | Date | null,
  now: Date = new Date()
): boolean {
  if (!deadlineAt) return false;
  const deadlineMs = new Date(deadlineAt).getTime();
  if (Number.isNaN(deadlineMs)) return false;
  return now.getTime() > deadlineMs;
}

export function hasTaskSkipReason(task: { skipReason?: number | null } | null | undefined): boolean {
  const reason = Number(task?.skipReason);
  return (
    reason === TaskSkipReason.LEAVE ||
    reason === TaskSkipReason.HOLIDAY ||
    reason === TaskSkipReason.WEEK_OFF
  );
}

export function isTaskIncompleteDisplay(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
    skipReason?: number | null;
  } | null | undefined,
  viewerUserType?: number | null,
  now: Date = new Date()
): boolean {
  if (!task) return false;
  if (hasTaskSkipReason(task)) return false;
  const taskUserType = task.userType ?? task.task?.userType;
  if (!canViewIncompleteStatus(viewerUserType, taskUserType)) return false;
  if (!isOpenScheduledTaskStatus(task.status)) return false;
  return isPastTaskDeadline(task.deadlineAt, now);
}

/** Effective status for badges/filters. Incomplete is never a DB value. */
export function getEffectiveTaskStatus(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
    skipReason?: number | null;
  } | null | undefined,
  viewerUserType?: number | null,
  now: Date = new Date()
): number | typeof TASK_INCOMPLETE_FILTER {
  if (isTaskIncompleteDisplay(task, viewerUserType, now)) {
    return TASK_INCOMPLETE_FILTER;
  }
  return Number(task?.status);
}

export function canAddPenaltyOnIncomplete(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
    incompletePenaltyDecision?: number | null;
    isIncompletePenaltyLocked?: boolean;
    isSalaryReleasedForTaskMonth?: boolean;
    hasTaskLinkedPenalty?: boolean;
  } | null | undefined,
  viewerUserType?: number | null
): boolean {
  if (!task) return false;
  const taskUserType = Number(task?.userType ?? task?.task?.userType);
  // Incomplete-task penalties apply to Employees and Site Supervisors.
  if (
    taskUserType !== UserType.GUARD &&
    taskUserType !== UserType.SITE_SUPERVISOR
  ) {
    return false;
  }
  if (!canViewIncompleteStatus(viewerUserType, taskUserType)) return false;

  const isIncomplete = isTaskIncompleteDisplay(task, viewerUserType);
  const isRescheduled = Number(task.status) === TaskStatus.RESCHEDULED;
  // Incomplete (past deadline) or rescheduled — penalty allowed until decided
  if (!isIncomplete && !isRescheduled) return false;

  if (task?.isIncompletePenaltyLocked) return false;
  if (task?.isSalaryReleasedForTaskMonth) return false;
  const decision = Number(task?.incompletePenaltyDecision);
  if (decision === 1 || decision === 2) return false; // APPLIED | WAIVED

  return (
    viewerUserType === UserType.COMPANY ||
    viewerUserType === UserType.COMPANY_ROLE ||
    viewerUserType === UserType.SUB_ADMIN ||
    viewerUserType === UserType.SITE_MANAGEMENT
  );
}

export function canAddTaskOnIncomplete(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
  } | null | undefined,
  viewerUserType?: number | null
): boolean {
  if (!isTaskIncompleteDisplay(task, viewerUserType)) return false;
  return (
    viewerUserType === UserType.COMPANY ||
    viewerUserType === UserType.COMPANY_ROLE ||
    viewerUserType === UserType.SUB_ADMIN ||
    viewerUserType === UserType.SITE_MANAGEMENT
  );
}

/** Same visibility as Add Task — reschedule is available on incomplete for those managers. */
export function canRescheduleOnIncomplete(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
  } | null | undefined,
  viewerUserType?: number | null
): boolean {
  return canAddTaskOnIncomplete(task, viewerUserType);
}
