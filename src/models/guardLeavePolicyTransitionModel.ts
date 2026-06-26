import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { GuardLeavePolicyTransitionStatus } from "../utils/enum";

export interface LeaveSummaryItem {
    leaveCode: string;
    leaveName: string;
    allocated: number;
    taken: number;
    remaining: number;
}

export interface GuardLeavePolicyTransitionDoc {
    guardId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    oldAssignmentId: mongoose.Types.ObjectId;
    newAssignmentId: mongoose.Types.ObjectId;
    oldLeaveSummary: LeaveSummaryItem[];
    newLeaveSummary: LeaveSummaryItem[];
    effectiveFrom: Date;
    status: GuardLeavePolicyTransitionStatus;
    confirmedBy?: mongoose.Types.ObjectId | null;
    confirmedAt?: Date | null;
}

const leaveSummaryItemSchema = new Schema<LeaveSummaryItem>(
    {
        leaveCode: { type: String, required: true, uppercase: true, trim: true },
        leaveName: { type: String, required: true, trim: true },
        allocated: { type: Number, required: true, min: 0 },
        taken: { type: Number, required: true, min: 0 },
        remaining: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const guardLeavePolicyTransitionSchema = new Schema<GuardLeavePolicyTransitionDoc>(
    {
        guardId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        oldAssignmentId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            default: null,
        },
        newAssignmentId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            required: true,
        },
        oldLeaveSummary: { type: [leaveSummaryItemSchema], default: [] },
        newLeaveSummary: { type: [leaveSummaryItemSchema], default: [] },
        effectiveFrom: { type: Date, required: true },
        status: {
            type: Number,
            enum: Object.values(GuardLeavePolicyTransitionStatus).filter((v) => typeof v === "number"),
            default: GuardLeavePolicyTransitionStatus.CONFIRMED,
        },
        confirmedBy: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        confirmedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

guardLeavePolicyTransitionSchema.index({ guardId: 1, createdAt: -1 });

export const GuardLeavePolicyTransition = model<GuardLeavePolicyTransitionDoc>(
    AppStatic.modelConstants.GuardLeavePolicyTransitionModel,
    guardLeavePolicyTransitionSchema
);
