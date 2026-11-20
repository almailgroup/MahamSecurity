import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { IncidentActionStatus, IncidentAssignType, UserType } from "../utils/enum";

export interface IncidentDocument {
    name: string;
    description: string;
    type: string;
    fileUrl: string;
    size: string;
    thumbnail?: string | null;
}

export interface IncidentResponseEntry {
    action: IncidentActionStatus;
    response: string;
    document?: IncidentDocument[] | null;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface incidentReportModelDoc {
    siteManagementId: mongoose.Schema.Types.ObjectId;
    siteSupervisorId?: mongoose.Schema.Types.ObjectId | null;
    companyId: mongoose.Schema.Types.ObjectId;
    guardId?: mongoose.Schema.Types.ObjectId;
    createdByType: UserType;
    createdById?: mongoose.Schema.Types.ObjectId;
    subject: string;
    description: string;
    incidentDate?: Date | null;
    incidentTypeId: mongoose.Types.ObjectId;
    document?: IncidentDocument[] | null;
    address: {
        fullAddress: string;
        displayAddress: string;
        street: string;
        city: string;
        zipCode: string;
        state: string;
        country: string;
    };
    location: {
        type: string;
        coordinates: [number, number];
    };
    assignedTo?: mongoose.Schema.Types.ObjectId[];
    assignedToRoleId?: mongoose.Schema.Types.ObjectId | null;
    /** Company role or site management. Null until the company assigns the incident. */
    assignType?: IncidentAssignType | null;
    siteResponse?: IncidentResponseEntry[] | null;
    companyResponse?: IncidentResponseEntry[] | null;
    siteStatus: IncidentActionStatus;
    status: IncidentActionStatus;
    isDeleted: number;
    /** Timestamp of the last automated reminder sent to the current assignee. */
    incidentLastReminderAt?: Date | null;
}

const incidentDocumentSchema = new Schema<IncidentDocument>(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true, default: "" },
        type: { type: String, required: true, trim: true },
        fileUrl: { type: String, required: true, trim: true },
        size: { type: String, required: true, trim: true },
        thumbnail: { type: String, required: false, default: null, trim: true },
    },
    { _id: false }
);

// Sub-schema for each response entry (one per action/status change)
const incidentResponseEntrySchema = new Schema<IncidentResponseEntry>(
    {
        action: {
            type: String,
            enum: Object.values(IncidentActionStatus),
            default: IncidentActionStatus.PENDING,
        },
        response: { type: String, trim: true, default: "" },
        document: { type: [incidentDocumentSchema], default: [] },
    },
    { timestamps: true }
);

const incidentReportSchema = new Schema<incidentReportModelDoc>(
    {
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            index: true,
        },
        siteSupervisorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            index: true,
        },
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },

        // Who created the report
        createdByType: {
            type: Number,
            enum: [UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
            default: UserType.GUARD,
            index: true,
        },
        // Creator user id
        createdById: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },
        subject: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        incidentDate: { type: Date, default: null },
        incidentTypeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.IncidentTypeModel,
            required: false,
            index: true,
        },
        document: {
            type: [incidentDocumentSchema],
            default: [],
        },
        address: {
            fullAddress: { type: String, trim: true, default: "" },
            displayAddress: { type: String, trim: true, default: "" },
            street: { type: String, trim: true, default: "" },
            city: { type: String, trim: true, default: "" },
            zipCode: { type: String, trim: true, default: "" },
            state: { type: String, trim: true, default: "" },
            country: { type: String, trim: true, default: "" },
        },
        location: {
            type: { default: "Point", type: String },
            coordinates: { default: [0, 0], type: [Number] },
        },

        // Current assignee of the incident report
        assignedTo: {
            type: [mongoose.Schema.Types.ObjectId],
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },

        // Role of the current assignee
        assignedToRoleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.RoleTemplateModel,
            default: null,
            index: true,
        },
        assignType: {
            type: Number,
            enum: [IncidentAssignType.ROLE, IncidentAssignType.SITE_MANAGEMENT, null],
            default: null,
            index: true,
        },

        // Array of responses — each entry saved per status change
        siteResponse: {
            type: [incidentResponseEntrySchema],
            default: [],
        },
        companyResponse: {
            type: [incidentResponseEntrySchema],
            default: [],
        },

        // Latest status snapshot — updated directly when company/site adds a response
        siteStatus: {
            type:    String,
            enum:    Object.values(IncidentActionStatus),
            default: IncidentActionStatus.PENDING,
        },
        status: {
            type:    String,
            enum:    Object.values(IncidentActionStatus),
            default: IncidentActionStatus.PENDING,
            comment: "Reflects company's latest action",
        },

        isDeleted: { type: Number, default: 0 },
        /** Timestamp of last automated reminder sent for the current assignee. Reset on reassignment. */
        incidentLastReminderAt: { type: Date, default: null },
    },
    { timestamps: true }
);

incidentReportSchema.index({ location: "2dsphere" });

export const IncidentReport = model<incidentReportModelDoc>(
    AppStatic.modelConstants.IncidentReportModel,
    incidentReportSchema
);
