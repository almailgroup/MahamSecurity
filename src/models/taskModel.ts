import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { TaskType } from "../utils/enum";

export interface taskModelDoc {
    guardId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    title: string;
    description: string;
    startDate: Date;
    endDate: Date;
    type: number;
    isDeleted: number;
}

const taskModelSchema = new Schema<taskModelDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        title: { type: String, trim: true },
        description: { type: String },
        startDate: { type: Date },
        endDate: { type: Date },
        type: { type: Number, enum: TaskType },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Task = model<taskModelDoc>(
    AppStatic.modelConstants.taskModel,
    taskModelSchema
);
