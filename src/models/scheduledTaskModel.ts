import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
    IncompleteTaskPenaltyDecision,
    TaskApprovedStatus,
    TaskSkipReason,
    TaskStatus,
    TaskType,
    UserType,
} from "../utils/enum";

export interface scheduledTaskModelDoc {
    guardId?: mongoose.Types.ObjectId | null;
    siteSupervisorId?: mongoose.Types.ObjectId | null;
    siteManagementId?: mongoose.Types.ObjectId | null;
    scheduleId?: mongoose.Types.ObjectId | null;
    taskId: mongoose.Types.ObjectId;
    startDate: Date;
    endDate: Date;
    type: number;
    userType: number;
    status: TaskStatus;
    /** Full-day leave / holiday / week-off — company record only; not worked by the guard. */
    skipReason?: TaskSkipReason | null;
    /** Calendar day this row occupied before the latest reschedule. */
    rescheduledFromDate?: Date | null;
    /** Skip reason on that previous day, when the move left a leave, holiday, or week-off. */
    rescheduledFromSkipReason?: TaskSkipReason | null;
    /** Informational: approved first/second-half leave. Task remains workable. */
    halfDayLeave?: boolean;
    /**
     * Assignee can see this day after a saved check-in on this row's date.
     * Stays true after checkout. Company and site lists do not use it.
     */
    visibleToAssignee?: boolean;
    lastRemindedAt?: Date | null;
    isApproved: number;
    approvedAt?: Date | null;
    attempts?: {
        attemptNumber: number;
        status: TaskStatus;
        statusHistory: {
            status: TaskStatus;
            note?: string;
            documents: string[];
            changedAt: Date;
        }[];
        rescheduleReason?: string;
        startedAt?: Date;
        completedAt?: Date;
        rescheduledAt?: Date;
    }[];
    /** Incomplete-task penalty: applied once or explicitly waived (no second penalty). Stored on the task only — not in the Penalty module. */
    incompletePenaltyDecision?: IncompleteTaskPenaltyDecision | null;
    incompletePenaltyAmount?: number | null;
    incompletePenaltyComments?: string | null;
    incompletePenaltyDecidedAt?: Date | null;
    incompletePenaltyDecidedBy?: mongoose.Types.ObjectId | null;
    isDeleted: number;
}

const statusHistorySchema = new Schema(
    {
        status: { type: Number, enum: TaskStatus, required: true },
        note: { type: String, required: false },
        documents: { type: [String], default: [] },
        changedAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

const taskAttemptSchema = new Schema(
    {
        attemptNumber: { type: Number, required: true },
        status: { type: Number, enum: TaskStatus, default: TaskStatus.PENDING },
        statusHistory: { type: [statusHistorySchema], default: [] },
        rescheduleReason: { type: String, required: false },
        startedAt: { type: Date, required: false },
        completedAt: { type: Date, required: false },
        rescheduledAt: { type: Date, required: false },
    },
    { _id: false }
);

const scheduledTaskModelSchema = new Schema<scheduledTaskModelDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: false,
            default: null,
        },
        siteSupervisorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: false,
            default: null,
        },
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: false,
            default: null,
        },
        scheduleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.SchedulingModel,
            required: false,
            default: null,
        },
        taskId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.taskModel,
            required: true,
        },
        startDate: { type: Date },
        endDate: { type: Date },
        type: { type: Number, enum: TaskType },
        userType: {
            type: Number,
            enum: UserType,
            default: UserType.GUARD,
        },
        status: { type: Number, enum: TaskStatus, default: TaskStatus.PENDING },
        skipReason: {
            type: Number,
            enum: [TaskSkipReason.LEAVE, TaskSkipReason.HOLIDAY, TaskSkipReason.WEEK_OFF],
            default: null,
            required: false,
        },
        rescheduledFromDate: { type: Date, default: null, required: false },
        rescheduledFromSkipReason: {
            type: Number,
            enum: [TaskSkipReason.LEAVE, TaskSkipReason.HOLIDAY, TaskSkipReason.WEEK_OFF],
            default: null,
            required: false,
        },
        halfDayLeave: { type: Boolean, default: false, required: false },
        visibleToAssignee: { type: Boolean, default: false, required: false },
        lastRemindedAt: { type: Date, default: null },
        isApproved: { type: Number, enum: TaskApprovedStatus, default: TaskApprovedStatus.PENDING },
        approvedAt: { type: Date, default: null },
        attempts: { type: [taskAttemptSchema], default: [] },
        incompletePenaltyDecision: {
            type: Number,
            enum: [
                IncompleteTaskPenaltyDecision.APPLIED,
                IncompleteTaskPenaltyDecision.WAIVED,
                IncompleteTaskPenaltyDecision.REVOKED,
            ],
            default: null,
            required: false,
        },
        incompletePenaltyAmount: { type: Number, default: null, required: false },
        incompletePenaltyComments: { type: String, default: null, required: false },
        incompletePenaltyDecidedAt: { type: Date, default: null, required: false },
        incompletePenaltyDecidedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            required: false,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

scheduledTaskModelSchema.index({ taskId: 1, type: 1, startDate: 1, endDate: 1, isDeleted: 1 });
scheduledTaskModelSchema.index({ guardId: 1, isDeleted: 1, visibleToAssignee: 1, startDate: -1 });
scheduledTaskModelSchema.index({ siteSupervisorId: 1, isDeleted: 1, visibleToAssignee: 1, startDate: -1 });

export const ScheduledTask = model<scheduledTaskModelDoc>(
    AppStatic.modelConstants.scheduledTaskModel,
    scheduledTaskModelSchema
);
