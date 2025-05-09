import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface companyModelDoc {
  name: string;
  email: string;
  password?: string;
  phoneNumber: string;
  profileImage: string;
  isDeleted: number;
  company: {
    companyName: string;
    companyEmail: string;
    mobile: string;
    address: string;
    currencyIcon: string;
    guardNumberPrefix: string;
    clientNumberPrefix: string;
    timezone: mongoose.ObjectId;
    systemDateFormat: mongoose.ObjectId;
    systemTimeFormat: mongoose.ObjectId;
  }
  settings: {
    appName: string;
    logo: string;
    lightLogo: string;
    favicon: string;
  };
}

const companyModelSchema = new Schema<companyModelDoc>(
  {
    name: { type: String },
    email: { type: String, unique: true, trim: true, lowercase: true },
    password: { type: String },
    phoneNumber: { type: String },
    profileImage: { type: String },
    isDeleted: { type: Number, default: 0 },
    company: {
      companyName: { type: String },
      companyEmail: { type: String },
      mobile: { type: String },
      address: { type: String },
      currencyIcon: { type: String },
      guardNumberPrefix: { type: String },
      clientNumberPrefix: { type: String },
      timezone: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.TimezoneModel,
      },
      systemDateFormat: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.DateFormatModel,
      },
      systemTimeFormat: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.TimeFormatModel,
      },
    },
    settings: {
      appName: { type: String },
      logo: { type: String },
      lightLogo: { type: String },
      favicon: { type: String }
    },
  },
  { timestamps: true }
);

export const Company = model<companyModelDoc>(
  AppStatic.modelConstants.CompanyModel,
  companyModelSchema
);
