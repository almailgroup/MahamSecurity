import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { TaskStatus, TaskType } from "../utils/enum";

export interface scheduledTaskModelDoc {
    guardId: mongoose.Types.ObjectId;
    taskId: mongoose.Types.ObjectId;
    startDate: Date;
    endDate: Date;
    type: number;
    status: number;
    note: string;
    isDeleted: number;
}

const scheduledTaskModelSchema = new Schema<scheduledTaskModelDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        taskId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.taskModel,
            required: true,
        },
        startDate: { type: Date },
        endDate: { type: Date },
        type: { type: Number, enum: TaskType },
        status: { type: Number, enum: TaskStatus, default: TaskStatus.PENDING },
        note: { type: String },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const ScheduledTask = model<scheduledTaskModelDoc>(
    AppStatic.modelConstants.scheduledTaskModel,
    scheduledTaskModelSchema
);
