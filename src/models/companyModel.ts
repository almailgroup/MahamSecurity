import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface companyModelDoc {
  company: mongoose.ObjectId;
  isDeleted: number;
  companyName: string;
  address: {
    fullAddress: string;
    country: string;
    state: string;
    city: string;
    street: string;
    zipCode: string;
  };
  countryId: mongoose.ObjectId;
  stateId: mongoose.ObjectId;
  cityId: mongoose.ObjectId;
  clientNumberPrefix: string;
  appName: string;
  logo: string;
  lightLogo: string;
  favicon: string;
  salaryUpdateAt: Date;
  /** IANA zone (e.g. Asia/Kolkata) for daily attendance calendar day and cron. */
  attendanceTimezone?: string | null;
  lastScheduleTransferDate?: string | null;
  lastTaskScheduleDate?: string | null;
  /** One-time backfill of leave/holiday/week-off scheduled task rows. */
  taskSkipBackfillDone?: boolean | null;
}

const companyModelSchema = new Schema<companyModelDoc>(
  {
    company: { type: mongoose.Types.ObjectId, ref: AppStatic.modelConstants.UserModel },
    isDeleted: { type: Number, default: 0 },
    companyName: { type: String },
    address: {
      fullAddress: String,
      country: String,
      state: String,
      city: String,
      street: String,
      zipCode: String,
    },
    countryId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.CountriesModel,
    },
    stateId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.StateModel,
    },
    cityId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.CityModel,
    },
    clientNumberPrefix: { type: String },
    appName: { type: String },
    logo: { type: String },
    lightLogo: { type: String },
    favicon: { type: String },
    salaryUpdateAt: { type: Date },
    attendanceTimezone: {
      type: String,
      default: null,
      trim: true,
    },
    lastScheduleTransferDate: {
      type: String,
      default: null,
      trim: true,
    },
    lastTaskScheduleDate: {
      type: String,
      default: null,
      trim: true,
    },
    taskSkipBackfillDone: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const Company = model<companyModelDoc>(
  AppStatic.modelConstants.CompanyModel,
  companyModelSchema
);
