import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export enum roleEnum {}
export interface UserModelDoc {
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  mobile: string;
  password: string;
  profileImage: string;
  isActive: number;
  isDeleted: number;
  google2faSecret: string;
  google2faStatus: number;
  hasSubAdmin: number;
  roleId: String;
  userType: number;
  lastLogin: Date;

  walletBalance: number;
  location: {
    type: string;
    coordinates: [number, number];
  };
}

const userModelSchema = new Schema<UserModelDoc>(
  {
    firstName: { type: String },
    lastName: { type: String },
    userName: { type: String },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String },
    password: { type: String },
    profileImage: { type: String, default: null },
    isActive: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    google2faSecret: { type: String, default: null },
    google2faStatus: {
      type: Number,
      default: 0,
      comment: "1 -> Active | 2 -> In-Active",
    },
    roleId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserTypeModel,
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
  },
  { timestamps: true }
);

userModelSchema.index({ location: "2dsphere" });

export const User = model<UserModelDoc>(
  AppStatic.modelConstants.UserModel,
  userModelSchema
);
