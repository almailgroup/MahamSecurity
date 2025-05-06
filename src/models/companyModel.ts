import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface companyModelDoc {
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
  appName: string;
  logo: string;
  lightLogo: string;
  favicon: string;
}

const companyModelSchema = new Schema<companyModelDoc>(
  {
    companyName: { type: String },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String },
    address: { type: String },
    currencyIcon: { type: String },
    guardNumberPrefix: { type: String },
    clientNumberPrefix: { type: String },
    timezone: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants,
    },
    systemDateFormat: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.DateFormatModel,
    },
    systemTimeFormat: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.TimeFormatModel,
    },
    appName: { type: String },
    logo: { type: String },
    lightLogo: { type: String },
    favicon: { type: String },
  },
  { timestamps: true }
);

export const Company = model<companyModelDoc>(
  AppStatic.modelConstants.CompanyModel,
  companyModelSchema
);
