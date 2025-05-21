import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export enum roleEnum { }
export interface userModelDoc {
  // firstName: string;
  // lastName: string;
  // userName: string;
  name: string;
  email: string;
  mobile: string;
  password: string;
  profileImage: string;
  isActive: number;
  isDeleted: number;
  google2faSecret: string;
  google2faStatus: number;
  hasSubAdmin: number;
  companyId: mongoose.ObjectId;
  packageId: mongoose.ObjectId;
  guardLimit: number;
  siteLimit: number;
  roleId: mongoose.ObjectId;
  userType: number;
  lastLogin: Date;
  expiryDate: Date;
  walletBalance: number;
  location: {
    type: string;
    coordinates: [number, number];
  };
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
}

const userModelSchema = new Schema<userModelDoc>(
  {
    // firstName: { type: String },
    // lastName: { type: String },
    // userName: { type: String },
    name: { type: String },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String },
    password: { type: String },
    profileImage: { type: String, default: null },
    expiryDate: { type: Date },
    isActive: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    google2faSecret: { type: String, default: null },
    google2faStatus: {
      type: Number,
      default: 2,
      comment: "1 -> Active | 2 -> In-Active",
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      default: null,
    },
    packageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.PackageModel,
      default: null,
    },
    guardLimit: { type: Number },
    siteLimit: { type: Number },
    roleId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.RoleModel,
      default: null,
    },
    userType: {
      type: Number,
      enum: UserType,
      required: true,
    },
    lastLogin: { type: Date, default: null },
    walletBalance: { type: Number, default: 0 },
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
  },
  { timestamps: true }
);

userModelSchema.index({ location: "2dsphere" });

export const User = model<userModelDoc>(
  AppStatic.modelConstants.UserModel,
  userModelSchema
);
