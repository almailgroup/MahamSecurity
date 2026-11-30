import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "../utils/enum";

export interface SelfieReminderActionHistoryDoc {
  companyId: mongoose.Types.ObjectId;
  guardId: mongoose.Types.ObjectId;
  siteManagementId?: mongoose.Types.ObjectId | null;
  schedulingId?: mongoose.Types.ObjectId | null;
  shiftDate: Date;
  selfieReminderId: mongoose.Types.ObjectId;
  eventType: SelfieReminderHistoryEventType;
  previousDecision?: SelfieReminderReviewDecision | null;
  newDecision?: SelfieReminderReviewDecision | null;
  previousReviewAction?: SelfieReminderReviewAction | null;
  newReviewAction?: SelfieReminderReviewAction | null;
  previousPenaltyAmount?: number | null;
  newPenaltyAmount?: number | null;
  remark?: string | null;
  performedBy: mongoose.Types.ObjectId;
  performedAt: Date;
  isDeleted: number;
}

const selfieReminderActionHistorySchema = new Schema<SelfieReminderActionHistoryDoc>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      required: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    siteManagementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    schedulingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
      default: null,
    },
    shiftDate: { type: Date, required: true },
    selfieReminderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SelfieReminderRequestModel,
      required: true,
      index: true,
    },
    eventType: {
      type: Number,
      enum: SelfieReminderHistoryEventType,
      required: true,
    },
    previousDecision: {
      type: Number,
      enum: SelfieReminderReviewDecision,
      default: null,
    },
    newDecision: {
      type: Number,
      enum: SelfieReminderReviewDecision,
      default: null,
    },
    previousReviewAction: {
      type: Number,
      enum: SelfieReminderReviewAction,
      default: null,
    },
    newReviewAction: {
      type: Number,
      enum: SelfieReminderReviewAction,
      default: null,
    },
    previousPenaltyAmount: { type: Number, default: null },
    newPenaltyAmount: { type: Number, default: null },
    remark: { type: String, default: null },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    performedAt: { type: Date, required: true },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

selfieReminderActionHistorySchema.index({
  selfieReminderId: 1,
  performedAt: -1,
  isDeleted: 1,
});
selfieReminderActionHistorySchema.index({
  guardId: 1,
  shiftDate: 1,
  isDeleted: 1,
});

export const SelfieReminderActionHistory = model<SelfieReminderActionHistoryDoc>(
  AppStatic.modelConstants.SelfieReminderActionHistoryModel,
  selfieReminderActionHistorySchema
);
