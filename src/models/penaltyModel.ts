import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { PenaltySource, PenaltyStatus, UserType } from "../utils/enum";

export interface IPenalty extends Document {
  guardId: mongoose.Types.ObjectId;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8); missing legacy rows = Employee */
  assigneeUserType?: number;
  companyId: mongoose.Types.ObjectId;
  siteManagementId: mongoose.Types.ObjectId;
  inspectionId?: mongoose.Types.ObjectId | null;
  /** Links back to selfie reminder when source is SELFIE_REMINDER. */
  selfieReminderId?: mongoose.Types.ObjectId | null;
  /** Where this penalty was created from. */
  source?: PenaltySource | null;
  comments?: string | null;
  sitePenaltyAmount: number;
  penaltyOptionId?: mongoose.Types.ObjectId | null;
  companyPenaltyAmount?: number | null;
  status: PenaltyStatus;
  rejectReason?: string | null;
  revokeReason?: string | null;
  actionBy?: mongoose.Types.ObjectId | null;
  actionAt?: Date | null;
  createdBy?: mongoose.Types.ObjectId | null;
  date: Date;
  attachments?: {
    name: string;
    path: string;
    size?: number | null;
    type?: string | null;
    thumbnail?: string | null;
  }[];
  location?: {
    type: "Point";
    coordinates: [number, number];
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

const penaltySchema = new Schema<IPenalty>(
  {
    guardId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    assigneeUserType: {
      type: Number,
      enum: [UserType.GUARD, UserType.SITE_SUPERVISOR],
      required: false,
      default: UserType.GUARD,
      index: true,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    siteManagementId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    inspectionId: {
      type: Schema.Types.ObjectId,
      // ref: AppStatic.modelConstants.UserModel,
      required: false,
      default: null,
    },
    selfieReminderId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SelfieReminderRequestModel,
      required: false,
      default: null,
      index: true,
    },
    source: {
      type: Number,
      enum: PenaltySource,
      required: false,
      default: PenaltySource.MANUAL,
      index: true,
    },
    comments: {
      type: String,
      required: false,
      default: "",
    },
    penaltyOptionId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.PenaltyOptionModel,
      required: false,
      default: null,
    },
    sitePenaltyAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    companyPenaltyAmount: {
      type: Number,
      required: false,
      default: null,
    },
    status: {
      type: Number,
      enum: [
        PenaltyStatus.PENDING,
        PenaltyStatus.APPROVED,
        PenaltyStatus.REJECTED,
        PenaltyStatus.REVOKED,
      ],
      default: PenaltyStatus.PENDING,
      required: true,
    },
    rejectReason: {
      type: String,
      required: false,
      default: null,
    },
    revokeReason: {
      type: String,
      required: false,
      default: null,
    },
    actionBy: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: false,
      default: null,
    },
    actionAt: {
      type: Date,
      required: false,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: false,
      default: null,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    attachments: {
      type: [
        {
          name: { type: String, required: true },
          path: { type: String, required: true },
          size: { type: Number, required: false, default: null },
          type: { type: String, required: false, default: null },
          thumbnail: { type: String, required: false, default: null },
        },
      ],
      required: false,
      default: [],
    },
    location: {
      type: new Schema(
        {
          type: { type: String, enum: ["Point"], default: "Point" },
          coordinates: { type: [Number], default: undefined },
        },
        { _id: false }
      ),
      required: false,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
penaltySchema.index({ guardId: 1, companyId: 1, status: 1 });
penaltySchema.index({ siteManagementId: 1, companyId: 1 });
penaltySchema.index({ createdBy: 1 });

export const Penalty = mongoose.model<IPenalty>("Penalty", penaltySchema);
