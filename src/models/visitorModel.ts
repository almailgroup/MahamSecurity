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

export interface VisitorVehicle {
    vehicleNo: string;
    vehicleImage: string;
}

export interface visitorModelDoc {
    guard: mongoose.ObjectId;
    site: mongoose.ObjectId;
    name: string;
    mobile: string;
    checkIn: Date;
    checkOut?: Date;
    civilIdImage: string;
    hasVehicle: boolean;
    vehicles: VisitorVehicle[];
    civilId?: string;
    passportNumber?: string;
    purpose: number;
    notes?: string;
    isDeleted: number;
}

const VisitorVehicleSchema = new Schema<VisitorVehicle>(
    {
        vehicleNo: { type: String },
        vehicleImage: { type: String },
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
        checkIn: { type: Date },
        checkOut: { type: Date },
        civilIdImage: { type: String, required: true },
        hasVehicle: { type: Boolean, default: true },
        vehicles: { type: [VisitorVehicleSchema], default: [] },
        civilId: { type: String },
        passportNumber: { type: String },
        purpose: {
            type: Number,
            enum: Purpose,
            required: true,
        },
        notes: { type: String },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    {
        timestamps: true,
    }
);

export const Visitor = model<visitorModelDoc>(AppStatic.modelConstants.VisitorModel, VisitorSchema);
