import { TaskStatus, UserType } from "@/actions/clientCommon";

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
 * Incomplete is a display-only overlay for management roles.
 * Guard assignees and Site assignees (site tasks) always keep the original DB status.
 */
export function canViewIncompleteStatus(
  viewerUserType?: number | null,
  taskUserType?: number | null
): boolean {
  if (viewerUserType === UserType.GUARD) return false;
  // Site viewing their own assigned site tasks: original status only
  if (viewerUserType === UserType.SITES && Number(taskUserType) === UserType.SITES) {
    return false;
  }
  return (
    viewerUserType === UserType.COMPANY ||
    viewerUserType === UserType.SUPERVISOR ||
    viewerUserType === UserType.SUB_ADMIN ||
    // Site managing guard tasks
    (viewerUserType === UserType.SITES && Number(taskUserType) === UserType.GUARD)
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

export function isTaskIncompleteDisplay(
  task: {
    status?: number | null;
    deadlineAt?: string | Date | null;
    userType?: number | null;
    task?: { userType?: number | null };
  } | null | undefined,
  viewerUserType?: number | null,
  now: Date = new Date()
): boolean {
  if (!task) return false;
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
  } | null | undefined,
  viewerUserType?: number | null
): boolean {
  if (!isTaskIncompleteDisplay(task, viewerUserType)) return false;
  const taskUserType = Number(task?.userType ?? task?.task?.userType);
  // Penalty only for guard incomplete tasks
  if (taskUserType !== UserType.GUARD) return false;
  return (
    viewerUserType === UserType.COMPANY ||
    viewerUserType === UserType.SUPERVISOR ||
    viewerUserType === UserType.SUB_ADMIN ||
    viewerUserType === UserType.SITES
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
  const taskUserType = Number(task?.userType ?? task?.task?.userType);
  if (taskUserType === UserType.SITES) {
    return (
      viewerUserType === UserType.COMPANY ||
      viewerUserType === UserType.SUPERVISOR ||
      viewerUserType === UserType.SUB_ADMIN
    );
  }
  return (
    viewerUserType === UserType.COMPANY ||
    viewerUserType === UserType.SUPERVISOR ||
    viewerUserType === UserType.SUB_ADMIN ||
    viewerUserType === UserType.SITES
  );
}
