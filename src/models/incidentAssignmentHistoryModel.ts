import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { IncidentAssignmentAction } from "../utils/enum";

export interface incidentAssignmentUserRef {
    user: mongoose.Types.ObjectId | null;
    userType: number | null;
    name: string | null;
}

export interface incidentAssignmentHistoryEntry {
    assignedBy: incidentAssignmentUserRef;
    assignedTo: incidentAssignmentUserRef;
    previousAssignee: incidentAssignmentUserRef | null;
    assignmentNotes?: string | null;
    action: IncidentAssignmentAction;
    createdAt: Date;
}

export interface incidentAssignmentHistoryModelDoc {
    incidentReportId: mongoose.Types.ObjectId;
    history: incidentAssignmentHistoryEntry[];
}

const userRefSubSchema = new Schema<incidentAssignmentUserRef>(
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

const incidentAssignmentHistoryEntrySchema = new Schema<incidentAssignmentHistoryEntry>(
    {
        assignedBy: {
            type: userRefSubSchema,
            default: () => ({ user: null, userType: null, name: null }),
        },
        assignedTo: {
            type: userRefSubSchema,
            default: () => ({ user: null, userType: null, name: null }),
        },
        previousAssignee: {
            type: userRefSubSchema,
            default: null,
        },
        assignmentNotes: { type: String, default: null, trim: true },
        action: {
            type: String,
            enum: Object.values(IncidentAssignmentAction),
            required: true,
            trim: true,
        },
        createdAt: { type: Date, default: () => new Date() },
    },
    { _id: false }
);

const incidentAssignmentHistoryModelSchema = new Schema<incidentAssignmentHistoryModelDoc>(
    {
        incidentReportId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.IncidentReportModel,
            required: true,
            unique: true,
            index: true,
        },
        history: {
            type: [incidentAssignmentHistoryEntrySchema],
            default: [],
        },
    },
    { timestamps: true }
);

export const IncidentAssignmentHistory = model<incidentAssignmentHistoryModelDoc>(
    AppStatic.modelConstants.IncidentAssignmentHistoryModel,
    incidentAssignmentHistoryModelSchema
);
