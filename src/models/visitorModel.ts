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

export interface visitorModelDoc {
    guard: mongoose.ObjectId;
    site: mongoose.ObjectId;
    name: string;
    mobile: string;
    checkIn: Date;
    checkOut?: Date;
    vehicleNo?: string;
    civilId?: string;
    passportNumber?: string;
    purpose: number;
    notes?: string;
    isDeleted: number;
}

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
        vehicleNo: { type: String },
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
