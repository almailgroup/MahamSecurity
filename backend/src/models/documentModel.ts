import mongoose, { Schema, Document as MongooseDocument } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface IDocument extends MongooseDocument {
    name: string;
    description?: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    thumbnail: string;
    type: number;
    user: mongoose.Types.ObjectId;
    leave: mongoose.Types.ObjectId;
    task: mongoose.Types.ObjectId;
    complain: mongoose.Types.ObjectId;
    note: mongoose.Types.ObjectId;
    news: mongoose.Types.ObjectId;
    incidentReport: mongoose.Types.ObjectId;
    announcement: mongoose.Types.ObjectId;
    policy: mongoose.Types.ObjectId;
    isDeleted: number;
}

export enum UserDocumentType {
    ADD_GURD = 1,
    PAYROLL = 2,
    LEAVE_DOC = 3,
    TASK = 4,
    SCHEDULED_TASK = 5,
    COMPLAIN = 6,
    COMPLAIN_REPLY = 7,
    VISITOR = 8,
    NOTE = 9,
    NEWS = 10,
    INCIDENT_REPORT = 11,
    ANNOUNCEMENT = 12,
    POLICY = 13,
    SITE_SUPERVISOR = 14,
}

const documentSchema = new Schema<IDocument>(
    {
        name: {
            type: String,
            required: false,
            trim: true,
        },
        type: {
            type: Number,
            enum: UserDocumentType,
        },
        description: {
            type: String,
            trim: true,
        },
        fileUrl: {
            type: String,
            required: false,
        },
        fileType: {
            type: String,
            required: false,
        },
        fileSize: {
            type: Number,
            required: false,
        },
        thumbnail: {
            type: String,
            required: false,
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        leave: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.LeaveModel,
            required: false,
        },
        task: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.taskModel,
            required: false,
        },
        complain: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.ComplainModel,
            required: false,
        },
        note: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.Note,
            required: false,
        },
        news: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.NewsModel,
            required: false,
        },
        incidentReport: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.IncidentReportModel,
            required: false,
        },
        announcement: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.AnnouncementModel,
            required: false,
        },
        policy: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.PolicyModel,
            required: false,
        },
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes",
        },
    },
    {
        timestamps: true,
    }
);

export const Document = mongoose.model<IDocument>(
    AppStatic.modelConstants.DocumentModel,
    documentSchema
);
