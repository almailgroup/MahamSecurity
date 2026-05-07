export enum ComplainHistoryAction {
   COMPLAINT_CREATED = "COMPLAINT_CREATED",
   COMPLAINT_UPDATED = "COMPLAINT_UPDATED",
   COMPLAINT_DELETED = "COMPLAINT_DELETED",
   STATUS_CHANGED = "STATUS_CHANGED",
   /** Reply text and/or new reply attachments without a status change */
   REPLY_ADDED = "REPLY_ADDED",
   /** Reply and status updated in the same request */
   REPLY_AND_STATUS_CHANGED = "REPLY_AND_STATUS_CHANGED",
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
   createdAt: string;
};

export type ComplainHistoryDocument = {
   id: string;
   complainId: string;
   history: ComplainHistoryEntry[];
   createdAt: string;
   updatedAt: string;
};
