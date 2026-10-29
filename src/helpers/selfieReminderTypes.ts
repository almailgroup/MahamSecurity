export enum SelfieReminderTargetType {
  GUARD = 1,
  GUARD_GROUP = 2,
  SITE = 3,
  SITES = 4,
}

export enum SelfieReminderReviewDecision {
  ACCEPTED = 1,
  REJECTED = 2,
}

export enum SelfieReminderReviewAction {
  ABSENT = 1,
  HALF_DAY = 2,
  PENALTY = 3,
}

export enum SelfieReminderHistoryEventType {
  APPROVED = 1,
  REJECTED = 2,
  ACTION_UPDATED = 3,
  SUPERSEDED = 4,
  ESCALATED = 5,
  REVOKED = 6,
}

export type SelfieReminderActionHistoryEntry = {
  _id: string;
  selfieReminderId: string;
  eventType: number;
  previousDecision: number | null;
  newDecision: number | null;
  previousReviewAction: number | null;
  newReviewAction: number | null;
  previousPenaltyAmount: number | null;
  newPenaltyAmount: number | null;
  remark: string | null;
  performedBy: string | null;
  performedByName: string | null;
  performedAt: string;
};
