import { TaskApprovedStatus, TaskStatus } from "../enum";

export interface TaskStatusHistoryEntry {
  status: TaskStatus;
  note?: string;
  documents: string[];
  changedAt: Date;
}

export interface TaskAttempt {
  attemptNumber: number;
  status: TaskStatus;
  statusHistory: TaskStatusHistoryEntry[];
  rescheduleReason?: string;
  startedAt?: Date;
  completedAt?: Date;
  rescheduledAt?: Date;
}

const uniqueDocuments = (documents: string[] = []) =>
  [...new Set(documents.filter((document) => typeof document === "string" && document.length > 0))];

/**
 * Existing ScheduledTask records predate attempts. Convert their legacy state
 * in memory the first time they are mutated so rollout does not require an
 * immediate data migration.
 */
export const ensureTaskAttempts = (task: any): TaskAttempt[] => {
  if (Array.isArray(task.attempts) && task.attempts.length > 0) {
    return task.attempts as TaskAttempt[];
  }

  const createdAt = task.createdAt ? new Date(task.createdAt) : new Date();
  const history: TaskStatusHistoryEntry[] = [
    {
      status: TaskStatus.PENDING,
      documents: [],
      changedAt: createdAt,
    },
  ];

  const legacyStatus = task.status || TaskStatus.PENDING;
  const lastHistoryStatus = history[history.length - 1]?.status;
  if (legacyStatus !== TaskStatus.RESCHEDULED && lastHistoryStatus !== legacyStatus) {
    history.push({
      status: legacyStatus,
      documents: [],
      changedAt: task.updatedAt ? new Date(task.updatedAt) : createdAt,
    });
  }

  const firstAttempt: TaskAttempt = {
    attemptNumber: 1,
    status: legacyStatus === TaskStatus.RESCHEDULED ? TaskStatus.COMPLETED : legacyStatus,
    statusHistory: history,
  };

  if (firstAttempt.status === TaskStatus.IN_PROGRESS) firstAttempt.startedAt = task.updatedAt || createdAt;
  if (firstAttempt.status === TaskStatus.COMPLETED) firstAttempt.completedAt = task.updatedAt || createdAt;

  if (legacyStatus === TaskStatus.RESCHEDULED) {
    firstAttempt.rescheduledAt = task.updatedAt ? new Date(task.updatedAt) : new Date();
    task.attempts = [
      firstAttempt,
      {
        attemptNumber: 2,
        status: TaskStatus.PENDING,
        statusHistory: [{
          status: TaskStatus.PENDING,
          documents: [],
          changedAt: firstAttempt.rescheduledAt,
        }],
      },
    ];
    task.status = TaskStatus.RESCHEDULED;
  } else {
    task.attempts = [firstAttempt];
  }

  task.markModified?.("attempts");
  return task.attempts as TaskAttempt[];
};

export const getCurrentTaskAttempt = (task: any): TaskAttempt => {
  const attempts: TaskAttempt[] = ensureTaskAttempts(task);
  return attempts[attempts.length - 1]!;
};

export const appendTaskAttemptStatus = (
  task: any,
  status: TaskStatus,
  options: {
    note?: string;
    documents?: string[];
    changedAt?: Date;
    replaceDocuments?: boolean;
  } = {}
) => {
  const attempt = getCurrentTaskAttempt(task);
  const changedAt = options.changedAt || new Date();
  const documents = uniqueDocuments(options.documents || []);

  attempt.status = status;

  // Keep a single In Progress history entry per attempt and update it in place.
  if (status === TaskStatus.IN_PROGRESS) {
    const inProgressIndexes = attempt.statusHistory
      .map((entry, index) => (entry.status === TaskStatus.IN_PROGRESS ? index : -1))
      .filter((index) => index >= 0);

    if (inProgressIndexes.length > 0) {
      const keepIndex = inProgressIndexes[0];
      const existing = attempt.statusHistory[keepIndex];

      if (options.note !== undefined) {
        existing.note = options.note || undefined;
      }

      if (options.replaceDocuments) {
        existing.documents = documents;
      } else if (documents.length > 0) {
        existing.documents = uniqueDocuments([...(existing.documents || []), ...documents]);
      }

      existing.changedAt = changedAt;

      for (let i = inProgressIndexes.length - 1; i >= 1; i--) {
        attempt.statusHistory.splice(inProgressIndexes[i], 1);
      }

      if (!attempt.startedAt) attempt.startedAt = changedAt;
      task.status = status;
      task.markModified?.("attempts");
      return attempt;
    }
  }

  attempt.statusHistory.push({
    status,
    ...(options.note ? { note: options.note } : {}),
    documents,
    changedAt,
  });

  if (status === TaskStatus.IN_PROGRESS && !attempt.startedAt) attempt.startedAt = changedAt;
  if (status === TaskStatus.COMPLETED) attempt.completedAt = changedAt;

  task.status = status;
  task.markModified?.("attempts");
  return attempt;
};

export const createNextTaskAttempt = (task: any, reason: string) => {
  const attempts = ensureTaskAttempts(task);
  const currentAttempt = attempts[attempts.length - 1];
  const now = new Date();

  currentAttempt.rescheduleReason = reason;
  currentAttempt.rescheduledAt = now;

  attempts.push({
    attemptNumber: currentAttempt.attemptNumber + 1,
    status: TaskStatus.PENDING,
    statusHistory: [{
      status: TaskStatus.PENDING,
      documents: [],
      changedAt: now,
    }],
  });

  task.status = TaskStatus.RESCHEDULED;
  task.isApproved = TaskApprovedStatus.PENDING;
  task.approvedAt = null;
  task.lastRemindedAt = null;
  task.markModified?.("attempts");
  return attempts[attempts.length - 1];
};

export const currentAttemptHasCompletionEvidence = (task: any) => {
  const attempt = getCurrentTaskAttempt(task);
  return attempt.statusHistory.some(
    (entry) =>
      entry.status === TaskStatus.COMPLETED &&
      !!entry.note?.trim() &&
      Array.isArray(entry.documents) &&
      entry.documents.length > 0
  );
};
