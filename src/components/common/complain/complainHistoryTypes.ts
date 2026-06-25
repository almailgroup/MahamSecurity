export enum ComplainHistoryAction {
   COMPLAINT_CREATED = "COMPLAINT_CREATED",
   COMPLAINT_UPDATED = "COMPLAINT_UPDATED",
   COMPLAINT_DELETED = "COMPLAINT_DELETED",
   STATUS_CHANGED = "STATUS_CHANGED",
   REPLY_ADDED = "REPLY_ADDED",
   REPLY_AND_STATUS_CHANGED = "REPLY_AND_STATUS_CHANGED",
   APPROVED = "APPROVED",
   ASSIGNED = "ASSIGNED",
   REASSIGNED = "REASSIGNED",
   ESCALATED = "ESCALATED",
   CLOSED = "CLOSED",
   AUTO_ESCALATED_TO_COMPANY = "AUTO_ESCALATED_TO_COMPANY",
}

export type ComplainHistoryActor = {
   user: string | null;
   userType: number | null;
   name: string | null;
};

export type ComplainHistoryEntry = {
   actionBy: ComplainHistoryActor;
   actionAssign: ComplainHistoryActor;
   fromStatus: number | null;
   toStatus: number | null;
   action: ComplainHistoryAction | string;
   reply?: string | null;
   assignmentNotes?: string | null;
   createdAt: string;
};

export type ComplainHistoryDocument = {
   id: string;
   complainId: string;
   history: ComplainHistoryEntry[];
   createdAt: string;
   updatedAt: string;
};
