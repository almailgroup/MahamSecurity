import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export interface notedModelDoc {
    guardId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    adminId: mongoose.Types.ObjectId;
    title: string;
    description: string;
    date: Date;
    isDeleted: number;
    createdBy: mongoose.Types.ObjectId;
    createdByType: number;
}

const notedModelSchema = new Schema<notedModelDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        adminId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        siteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        title: { type: String, trim: true },
        description: { type: String },
        date: { type: Date },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        createdByType: {
            type: Number,
            enum: UserType,
        },
    },
    { timestamps: true }
);

export const Note = model<notedModelDoc>(AppStatic.modelConstants.Note, notedModelSchema);
