import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { IncidentReportAction } from "../utils/enum";

export interface IncidentReportResponseDoc {
    action: number;
    response?: string;
    updatedBy?: mongoose.Types.ObjectId;
    updatedAt?: Date;
}

export interface incidentReportModelDoc {
    userId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    subject: string;
    description: string;
    latitude?: number;
    longitude?: number;
    siteResponse?: IncidentReportResponseDoc;
    companyResponse?: IncidentReportResponseDoc;
    isDeleted: number;
}

const incidentReportResponseSchema = new Schema<IncidentReportResponseDoc>(
    {
        action: {
            type: Number,
            enum: [
                IncidentReportAction.OPEN,
                IncidentReportAction.UNDER_INVESTIGATION,
                IncidentReportAction.CLOSE,
            ],
            default: IncidentReportAction.OPEN,
        },
        response: { type: String, default: null, trim: true },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        updatedAt: { type: Date, default: null },
    },
    { _id: false }
);

const incidentReportModelSchema = new Schema<incidentReportModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        siteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        subject: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
        siteResponse: { type: incidentReportResponseSchema, default: null },
        companyResponse: { type: incidentReportResponseSchema, default: null },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

incidentReportModelSchema.index({ companyId: 1, siteId: 1, isDeleted: 1 });

export const IncidentReport = model<incidentReportModelDoc>(
    AppStatic.modelConstants.IncidentReportModel,
    incidentReportModelSchema
);
