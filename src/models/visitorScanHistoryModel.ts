import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface visitorScanHistoryModelDoc {
    visitor: mongoose.ObjectId;
    scannedBy: mongoose.ObjectId;
    location: string;
}

const VisitorScanHistorySchema = new Schema<visitorScanHistoryModelDoc>(
    {
        visitor: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.VisitorModel,
            required: true,
        },
        scannedBy: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        location: {
            type: String,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// Indexes for performance
VisitorScanHistorySchema.index({ visitor: 1 });
VisitorScanHistorySchema.index({ scannedBy: 1 });

export const VisitorScanHistory = model<visitorScanHistoryModelDoc>(
    AppStatic.modelConstants.VisitorScanHistoryModel,
    VisitorScanHistorySchema
);
