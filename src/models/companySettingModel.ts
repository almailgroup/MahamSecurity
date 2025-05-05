import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface companySettingModelDoc {
    companyName: string;
    email: string;
    mobile: string;
    address: string;
    currencyIcon: string;
    guardNumberPrefix: string;
    clientNumberPrefix: string;
    timezone: mongoose.ObjectId;
    systemDateFormat: mongoose.ObjectId;
    systemTimeFormat: mongoose.ObjectId;
}

const companySettingModelSchema = new Schema<companySettingModelDoc>({
    companyName: { type: String },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String },
    address: { type: String },
    currencyIcon: { type: String },
    guardNumberPrefix: { type: String },
    clientNumberPrefix: { type: String },
    timezone: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants
    },
    systemDateFormat: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.DateFormatModel,
    },
    systemTimeFormat: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.TimeFormatModel,
    },

}, { timestamps: true })

export const CompanySetting = model<companySettingModelDoc>(AppStatic.modelConstants.CompanySettingModel, companySettingModelSchema)