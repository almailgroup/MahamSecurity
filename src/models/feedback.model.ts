import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface FeedbackDocument {
    name: string;
    description: string;
    type: string;
    fileUrl: string;
    size: string;
}

const feedbackDocumentSchema = new Schema<FeedbackDocument>(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true, default: "" },
        type: { type: String, required: true, trim: true },
        fileUrl: { type: String, required: true, trim: true },
        size: { type: String, required: true, trim: true }
    },
    { _id: false }
);

export interface feedbackModelDoc {
    guardId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    adminId: mongoose.Types.ObjectId;
    document?: FeedbackDocument[] | null;
    title: string;
    description: string;
    date: Date;
    isDeleted: number;
    createdBy: mongoose.Types.ObjectId;
    createdByType: number;
}

const feedbackModelSchema = new Schema<feedbackModelDoc>(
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
        document: {
            type: [feedbackDocumentSchema],
            default: [],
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
        },
    },
    { timestamps: true }
);

export const Feedback = model<feedbackModelDoc>(AppStatic.modelConstants.Feedback, feedbackModelSchema);
