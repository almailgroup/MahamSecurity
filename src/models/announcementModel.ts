import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

// targetType = UserType values: COMPANY=3, GUARD=5, SITE_MANAGEMENT=6, SITE_SUPERVISOR=8
export const AnnouncementTargetTypeValues = [
  UserType.COMPANY,
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
] as const;
export type AnnouncementTargetType = typeof AnnouncementTargetTypeValues[number];

export interface ILanguage {
  en: string;
  hi: string;
  ar: string;
  ur: string;
}

export interface announcementModelDoc {
  title: ILanguage;
  description: ILanguage;
  targetType: AnnouncementTargetType;
  targetOwner: boolean;
  roleCodes: string[];
  roleIds: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  createdByType: number;
  companyId: mongoose.Types.ObjectId | null;
  status: number;  // 1 = Active | 2 = Inactive
  isDeleted: number;
}

const languageSchema = new Schema(
  {
    en: { type: String, required: true, trim: true },
    hi: { type: String, default: "",   trim: true },
    ar: { type: String, default: "",   trim: true },
    ur: { type: String, default: "",   trim: true },
  },
  { _id: false }
);

const announcementSchema = new Schema<announcementModelDoc>(
  {
    title:       { type: languageSchema, required: true },
    description: { type: languageSchema, required: true },

    targetType: {
      type: Number,
      enum: AnnouncementTargetTypeValues,
      required: true,
      comment: "3 -> Company | 5 -> Guard | 6 -> Site Management | 8 -> Site Supervisor",
    },

    targetOwner: {
      type: Boolean,
      default: false,
      comment: "When targetType=Company: include the company owner (root) account",
    },

    roleCodes: { type: [String], default: [] },

    roleIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: AppStatic.modelConstants.RoleModel,
      default: [],
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },

    createdByType: {
      type: Number,
      enum: Object.values(UserType).filter((v) => typeof v === "number"),
      required: true,
    },

    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      default: null,
    },

    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    status:    { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
  },
  { timestamps: true }
);

export const Announcement = model<announcementModelDoc>(
  AppStatic.modelConstants.AnnouncementModel,
  announcementSchema
);
