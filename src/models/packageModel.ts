import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export enum Interval {
    Basic = 0,
    Monthly = 1,
    Quarterly = 2,
    Yearly = 3
}

export interface Package {
    title: string;
    interval: Interval;
    amount: number;
    guardLimit: number;
    siteLimit: number;
    showUserLoggedHistory: boolean;
    couponApplicable: boolean
    isDeleted: number
}


const PackagerSchema = new Schema<Package>(
    {
        title: { type: String },
        interval: {
            type: Number,
            enum: Interval,
            required: true
        },
        amount: { type: Number },
        guardLimit: { type: Number },
        siteLimit: { type: Number },
        showUserLoggedHistory: { type: Boolean },
        couponApplicable: { type: Boolean },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Package = model<Package>(AppStatic.modelConstants.PackageModel, PackagerSchema);
