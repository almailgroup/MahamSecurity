import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface sosModelDoc {
    userId: mongoose.Types.ObjectId;
    companyId?: mongoose.Types.ObjectId;
    siteManagementId?: mongoose.Types.ObjectId;
    siteSupervisorId?: mongoose.Types.ObjectId;
    alertType: string;
    alertTime: Date;
    message?: string;
    address: {
        fullAddress: string;
        country: string;
        state: string;
        city: string;
        street: string;
        zipCode: string;
    };
    location: {
        type: string;
        coordinates: [number, number];
    };
    notes?: string;
    isDeleted: number;
    responses: {
        userId: mongoose.Types.ObjectId;
        message: string;
        createdAt: Date;
    }[];
}

const sosModelSchema = new Schema<sosModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        siteSupervisorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        alertType: {
            type: String,
            default: "emergency",
        },
        alertTime: {
            type: Date,
        },
        message: {
            type: String,
        },
        address: {
            fullAddress: String,
            country: String,
            state: String,
            city: String,
            street: String,
            zipCode: String,
        },
        location: {
            type: {
                default: "Point",
                type: String,
            },
            coordinates: {
                default: [0, 0],
                type: [Number],
            },
        },
        notes: {
            type: String,
        },
        responses: [
            {
                userId: { type: mongoose.Schema.Types.ObjectId, ref: AppStatic.modelConstants.UserModel },
                message: { type: String, required: true },
                createdAt: { type: Date, default: Date.now }
            }
        ],
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes",
        },
    },
    { timestamps: true }
);
sosModelSchema.index({ location: "2dsphere" });

export const sos = model<sosModelDoc>(AppStatic.modelConstants.SosModel, sosModelSchema);
