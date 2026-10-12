import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { TaskActiveStatus, TaskType, UserType, TaskPriority } from "../utils/enum";

export interface taskModelDoc {
    guardId?: mongoose.Types.ObjectId | null;
    siteSupervisorId?: mongoose.Types.ObjectId | null;
    siteManagementId?: mongoose.Types.ObjectId | null;
    scheduleId?: mongoose.Types.ObjectId | null;
    title: string;
    description: string;
    startDate: Date;
    endDate: Date;
    type: number;
    userType: number;
    createdBy: mongoose.Types.ObjectId;
    status: number;
    priority: TaskPriority;
    daysOfWeek?: number[];
    isDeleted: number;
}

const taskModelSchema = new Schema<taskModelDoc>(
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
        title: { type: String, trim: true },
        description: { type: String },
        startDate: { type: Date },
        endDate: { type: Date },
        type: { type: Number, enum: TaskType },
        userType: {
            type: Number,
            enum: UserType,
            default: UserType.GUARD,
        },
        priority: {
            type: Number,
            enum: TaskPriority,
            default: TaskPriority.MEDIUM,
        },
        daysOfWeek: {
            type: [Number],
            default: undefined,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        status: {
            type: Number,
            enum: TaskActiveStatus,
            default: TaskActiveStatus.ACTIVE,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Task = model<taskModelDoc>(AppStatic.modelConstants.taskModel, taskModelSchema);
