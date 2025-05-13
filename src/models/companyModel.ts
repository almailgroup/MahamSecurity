import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface companyModelDoc {
  company: mongoose.ObjectId;
  isActive: number;
  isDeleted: number;
  companyName: string;
  address: string;
  clientNumberPrefix: string;
  appName: string;
  logo: string;
  lightLogo: string;
  favicon: string;
}

const companyModelSchema = new Schema<companyModelDoc>(
  {
    company: { type: mongoose.Types.ObjectId, ref: AppStatic.modelConstants.UserModel },
    isActive: { type: Number, default: 1 },
    isDeleted: { type: Number, default: 0 },
    companyName: { type: String },
    address: { type: String },
    clientNumberPrefix: { type: String },
    appName: { type: String },
    logo: { type: String },
    lightLogo: { type: String },
    favicon: { type: String }
  },
  { timestamps: true }
);

export const Company = model<companyModelDoc>(
  AppStatic.modelConstants.CompanyModel,
  companyModelSchema
);
