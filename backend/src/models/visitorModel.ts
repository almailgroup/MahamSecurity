import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export enum Purpose {
    Visitor = 1,
    Meeting = 2,
    Delivery = 3,
    Interview = 4,
    Maintenance = 5,
    Other = 6,
}

export interface VisitorDocument {
    fileId: mongoose.Types.ObjectId;
}

export interface VisitorVehicle {
    vehicleNo: string;
    vehicleImage: mongoose.Types.ObjectId;
}

export interface visitorModelDoc {
    guard: mongoose.ObjectId;
    site: mongoose.ObjectId;
    name: string;
    mobile: string;
    email?: string;
    checkIn: Date;
    checkOut?: Date;
    civilIdImages: VisitorDocument[];
    passportImages: VisitorDocument[];
    hasVehicle: boolean;
    vehicles: VisitorVehicle[];
    civilId?: string;
    passportNumber?: string;
    purpose: number;
    reason?: string | null;
    notes?: string;
    isDeleted: number;
    visitorPassId?: string;
}

const VisitorDocumentSchema = new Schema<VisitorDocument>(
    {
        fileId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.DocumentModel,
            required: true,
        },
    },
    { _id: false }
);

const VisitorVehicleSchema = new Schema<VisitorVehicle>(
    {
        vehicleNo: { type: String },
        vehicleImage: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.DocumentModel,
        },
    },
    { _id: false }
);

const VisitorSchema = new Schema<visitorModelDoc>(
    {
        guard: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        site: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        name: { type: String },
        mobile: { type: String },
        email: { type: String },
        checkIn: { type: Date },
        checkOut: { type: Date },
        civilIdImages: { type: [VisitorDocumentSchema], default: [] },
        passportImages: { type: [VisitorDocumentSchema], default: [] },
        hasVehicle: { type: Boolean, default: true },
        vehicles: { type: [VisitorVehicleSchema], default: [] },
        civilId: { type: String },
        passportNumber: { type: String },
        purpose: {
            type: Number,
            enum: Purpose,
            required: true,
        },
        reason: { type: String, default: null, trim: true },
        notes: { type: String },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
        visitorPassId: { type: String, unique: true, sparse: true },
    },
    {
        timestamps: true,
    }
);

export const Visitor = model<visitorModelDoc>(AppStatic.modelConstants.VisitorModel, VisitorSchema);
