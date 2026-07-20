import { TaskStatus } from "@/actions/clientCommon";

export interface TaskAttemptHistoryEntry {
   status: TaskStatus;
   note?: string;
   documents?: string[];
   changedAt: string;
}

export interface ScheduledTaskAttempt {
   attemptNumber: number;
   status: TaskStatus;
   statusHistory: TaskAttemptHistoryEntry[];
   rescheduleReason?: string;
   startedAt?: string;
   completedAt?: string;
   rescheduledAt?: string;
}

export const getAttemptDocuments = (attempt?: ScheduledTaskAttempt) =>
   Array.from(
      new Set(
         (attempt?.statusHistory || []).flatMap((entry) =>
            Array.isArray(entry.documents) ? entry.documents : []
         )
      )
   );

export const normalizeScheduledTaskAttempts = (task: any): ScheduledTaskAttempt[] => {
   if (Array.isArray(task?.attempts) && task.attempts.length > 0) {
      return [...task.attempts].sort((a, b) => a.attemptNumber - b.attemptNumber);
   }

   const createdAt = task?.createdAt || new Date().toISOString();
   const legacyDocuments = [
      ...(Array.isArray(task?.scheduledTaskDocuments)
         ? task.scheduledTaskDocuments.map((document: any) => document.fileUrl).filter(Boolean)
         : []),
   ];
   const statusHistory: TaskAttemptHistoryEntry[] = [
      { status: TaskStatus.PENDING, changedAt: createdAt, documents: [] },
   ];

   if (statusHistory[statusHistory.length - 1]?.status !== task?.status && task?.status !== TaskStatus.RESCHEDULED) {
      statusHistory.push({
         status: task?.status || TaskStatus.PENDING,
         documents: task?.status === TaskStatus.COMPLETED ? legacyDocuments : [],
         changedAt: task?.updatedAt || createdAt,
      });
   }

   const firstAttempt: ScheduledTaskAttempt = {
      attemptNumber: 1,
      status: task?.status === TaskStatus.RESCHEDULED ? TaskStatus.COMPLETED : task?.status || TaskStatus.PENDING,
      statusHistory,
      ...(task?.status === TaskStatus.IN_PROGRESS ? { startedAt: task?.updatedAt } : {}),
      ...(task?.status === TaskStatus.COMPLETED ? { completedAt: task?.updatedAt } : {}),
   };

   if (task?.status !== TaskStatus.RESCHEDULED) return [firstAttempt];

   firstAttempt.rescheduledAt = task?.updatedAt;
   return [
      firstAttempt,
      {
         attemptNumber: 2,
         status: TaskStatus.PENDING,
         statusHistory: [{
            status: TaskStatus.PENDING,
            documents: [],
            changedAt: task?.updatedAt || createdAt,
         }],
      },
   ];
};
