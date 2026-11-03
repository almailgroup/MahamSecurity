import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export type SendEmailLocalizedContent = {
  subject?: string;
  description?: string;
};

export type SendEmailAttachment = {
  path: string;
  fileName: string;
  mimeType?: string;
  size?: number;
  thumbnail?: string | null;
};

export interface ISendEmail {
  senderId: mongoose.Types.ObjectId;
  senderType?: number;
  contents: Record<string, SendEmailLocalizedContent>;
  attachments?: SendEmailAttachment[];
  recipientIds?: mongoose.Types.ObjectId[];
  targetType?: "company" | "site_management" | "site_supervisor" | "guard";
  targetOwner?: boolean;
  selectedTargets?: { id: string; name: string }[];
  sentCount?: number;
  skippedCount?: number;
  failedCount?: number;
}

const localizedContentSchema = new Schema(
  {
    subject: { type: String },
    description: { type: String },
  },
  { _id: false }
);

const attachmentSchema = new Schema(
  {
    path: { type: String, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String },
    size: { type: Number },
    thumbnail: { type: String, required: false, default: null },
  },
  { _id: false }
);

const selectedTargetSchema = new Schema(
  {
    id: { type: String },
    name: { type: String },
  },
  { _id: false }
);

const sendEmailSchema = new Schema<ISendEmail>(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    senderType: {
      type: Number,
      enum: UserType,
    },
    contents: {
      type: Schema.Types.Mixed,
      required: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    recipientIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    targetType: {
      type: String,
      enum: ["company", "site_management", "site_supervisor", "guard"],
    },
    targetOwner: {
      type: Boolean,
      default: false,
    },
    selectedTargets: {
      type: [selectedTargetSchema],
      default: [],
    },
    sentCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

sendEmailSchema.index({ senderId: 1, createdAt: -1 });

export const SendEmail = model<ISendEmail>(
  AppStatic.modelConstants.SendEmailModel,
  sendEmailSchema
);
