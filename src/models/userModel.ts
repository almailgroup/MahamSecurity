import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export enum roleEnum { }
export interface userModelDoc {
  name: string;
  email: string;
  mobile: string;
  password: string;
  profileImage: string;
  isActive: number;
  isDeleted: number;
  deletedAt: Date;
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
    displayAddress: string;
    country: string;
    state: string;
    city: string;
    street: string;
    zipCode: string;
  };
  countryId: mongoose.ObjectId;
  stateId: mongoose.ObjectId;
  cityId: mongoose.ObjectId;
  /** Geofence radius from site center, in kilometers. Legacy rows may still hold meter-scale numbers until migrated. */
  allowedRadius?: number;
  /** Site override: enable/disable selfie reminders (null = inherit company). */
  selfieReminderEnabled?: boolean | null;
  /** Site override: mid-shift selfie reminder count (null = inherit company). */
  selfieReminderCount?: number | null;
  /** Site override: minutes after reminder to upload (null = inherit company). */
  selfieActionTimeoutMinutes?: number | null;
  /** Site override: minutes to upload after warning (null = inherit company). */
  selfieWarningUploadMinutes?: number | null;
  /** Site override: minutes before another manual reminder (null = inherit company). */
  selfieReminderResendCooldownMinutes?: number | null;
  // QR fields — only populated for userType = SITES
  qrKey: string | null;
  qrGeneratedAt: Date | null;
  qrGeneratedBy: mongoose.ObjectId | null;
  /** Preferred notification / UI language (en|ar|hi|ur). ne|ta temporarily disabled. */
  language?: string;
}

const userModelSchema = new Schema<userModelDoc>(
  {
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
    deletedAt: { type: Date, default: null },
    google2faSecret: { type: String, default: null },
    google2faStatus: {
      type: Number,
      default: 2,
      comment: "1 -> Active | 2 -> In-Active",
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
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
      displayAddress: String,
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
    allowedRadius: {
      type: Number,
      default: null,
      comment: "Geofence radius in kilometers",
    },
    selfieReminderEnabled: {
      type: Boolean,
      default: null,
      comment: "Site override for selfie reminder enabled; null inherits company",
    },
    selfieReminderCount: {
      type: Number,
      default: null,
      comment: "Site override for selfie reminder count; null inherits company",
    },
    selfieActionTimeoutMinutes: {
      type: Number,
      default: null,
      comment: "Site override for selfie action timeout minutes; null inherits company",
    },
    selfieWarningUploadMinutes: {
      type: Number,
      default: null,
      comment: "Site override for upload minutes after warning; null inherits company",
    },
    selfieReminderResendCooldownMinutes: {
      type: Number,
      default: null,
      comment: "Site override for manual reminder resend cooldown; null inherits company",
    },
    // QR fields — only populated for userType = SITES
    qrKey: {
      type: String,
      default: null,
      sparse: true,   // sparse index: only indexes documents where qrKey is not null
    },
    qrGeneratedAt: {
      type: Date,
      default: null,
    },
    qrGeneratedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    language: {
      type: String,
      default: "en",
      enum: [
        "en",
        "ar",
        "hi",
        "ur",
        // "ne", // Nepali — temporarily disabled
        // "ta", // Tamil — temporarily disabled
      ],
    },
  },
  { timestamps: true }
);

userModelSchema.index({ location: "2dsphere" });
userModelSchema.index({ qrKey: 1 }, { sparse: true });
userModelSchema.index({ userType: 1, companyId: 1, isDeleted: 1, isActive: 1 });

// Handles save() and create()
userModelSchema.pre("save", function (next) {
  if (this.isModified("isDeleted") && this.isDeleted === 1 && !this.deletedAt) {
    this.deletedAt = new Date();
  }
  next();
});

// Handles findOneAndUpdate, updateMany, updateOne
userModelSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function (next) {
  const update = this.getUpdate() as any;

  // Support both direct and $set
  const isDeletedValue = update?.isDeleted ?? update?.$set?.isDeleted;

  if (isDeletedValue === 1) {
    const hasDeletedAt = update?.deletedAt || update?.$set?.deletedAt;

    if (!hasDeletedAt) {
      const now = new Date();
      if (update.$set) {
        update.$set.deletedAt = now;
      } else {
        update.deletedAt = now;
      }
    }
  }

  next();
});

export const User = model<userModelDoc>(AppStatic.modelConstants.UserModel, userModelSchema);
