import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { LeaveEditHistoryAction } from "../utils/enum";

export interface leaveEditHistoryUserRef {
    user: mongoose.Types.ObjectId | null;
    userType: number | null;
    name: string | null;
}

export interface leaveEditDateSnapshot {
    date: string;
    durationType: number;
}

export interface leaveEditSnapshot {
    leaveCode?: string | null;
    leaveName?: string | null;
    companyLeaveTypeId?: string | null;
    leaveType?: number | null;
    totalDays?: number;
    leaveDate?: leaveEditDateSnapshot[];
    reason?: string | null;
    siteStatus?: number | null;
    companyStatus?: number | null;
}

export interface leaveEditHistoryEntry {
    actionBy: leaveEditHistoryUserRef;
    action: LeaveEditHistoryAction;
    before: leaveEditSnapshot;
    after: leaveEditSnapshot;
    resetCompanyApproval?: boolean;
    createdAt: Date;
}

export interface leaveEditHistoryModelDoc {
    leaveId: mongoose.Types.ObjectId;
    history: leaveEditHistoryEntry[];
}

const userRefSubSchema = new Schema<leaveEditHistoryUserRef>(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        userType: {
            type: Number,
            default: null,
        },
        name: {
            type: String,
            default: null,
            trim: true,
        },
    },
    { _id: false }
);

const leaveEditDateSnapshotSchema = new Schema<leaveEditDateSnapshot>(
    {
        date: { type: String, required: true, trim: true },
        durationType: { type: Number, required: true },
    },
    { _id: false }
);

const leaveEditSnapshotSchema = new Schema<leaveEditSnapshot>(
    {
        leaveCode: { type: String, default: null, trim: true },
        leaveName: { type: String, default: null, trim: true },
        companyLeaveTypeId: { type: String, default: null, trim: true },
        leaveType: { type: Number, default: null },
        totalDays: { type: Number, default: null },
        leaveDate: { type: [leaveEditDateSnapshotSchema], default: [] },
        reason: { type: String, default: null, trim: true },
        siteStatus: { type: Number, default: null },
        companyStatus: { type: Number, default: null },
    },
    { _id: false }
);

const leaveEditHistoryEntrySchema = new Schema<leaveEditHistoryEntry>(
    {
        actionBy: {
            type: userRefSubSchema,
            default: () => ({ user: null, userType: null, name: null }),
        },
        action: {
            type: String,
            enum: Object.values(LeaveEditHistoryAction),
            required: true,
            trim: true,
        },
        before: {
            type: leaveEditSnapshotSchema,
            required: true,
        },
        after: {
            type: leaveEditSnapshotSchema,
            required: true,
        },
        resetCompanyApproval: { type: Boolean, default: false },
        createdAt: { type: Date, default: () => new Date() },
    },
    { _id: false }
);

const leaveEditHistoryModelSchema = new Schema<leaveEditHistoryModelDoc>(
    {
        leaveId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.LeaveModel,
            required: true,
            unique: true,
            index: true,
        },
        history: {
            type: [leaveEditHistoryEntrySchema],
            default: [],
        },
    },
    { timestamps: true }
);

export const LeaveEditHistory = model<leaveEditHistoryModelDoc>(
    AppStatic.modelConstants.LeaveEditHistoryModel,
    leaveEditHistoryModelSchema
);
