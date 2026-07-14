import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

// targetType = UserType values: COMPANY=3, GUARD=5, SITES=8
export const TargetTypeValues = [UserType.COMPANY, UserType.GUARD, UserType.SITES] as const;
export type TargetType = typeof TargetTypeValues[number];

export interface INewsDocument {
  name: string;
  description: string;
  type: string;
  fileUrl: string;
  size: string;
}
export interface ILanguage {
  en: string;
  hi: string;
  ar: string;
  ur: string;
}

export interface newsModelDoc {
  title: ILanguage;
  description: ILanguage;
  targetType: TargetType;
  // RoleTemplate roleCodes — stored as strings for reference
  roleCodes: string[];
  // Resolved Role _ids from Role table
  roleIds: mongoose.Types.ObjectId[];
  documents: INewsDocument[];
  createdBy: mongoose.Types.ObjectId;
  createdByType: number;
  // Company login હોય ત્યારે store થશે, Admin માટે null રહેશે
  companyId: mongoose.Types.ObjectId | null;
  status: number; // 1 = Active | 2 = Inactive
  isDeleted: number;
}

const languageSchema = new Schema(
  {
    en: {
      type: String,
      required: true,
      trim: true,
    },
    hi: {
      type: String,
      default: "",
      trim: true,
    },
    ar: {
      type: String,
      default: "",
      trim: true,
    },
    ur: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const documentSchema = new Schema<INewsDocument>(
  {
    name:        { type: String, default: "" },
    description: { type: String, default: "" },
    type:        { type: String, default: "" },
    fileUrl:     { type: String, default: "" },
    size:        { type: String, default: "" },
  },
  { _id: false }
);

const newsSchema = new Schema<newsModelDoc>(
  {
    title: {
      type: languageSchema,
      required: true,
    },
    description: {
      type: languageSchema,
      required: true,
    },
    targetType: {
      type: Number,
      enum: TargetTypeValues,
      required: true,
      comment: "3 -> Company | 5 -> Guard | 8 -> Site",
    },

    // Selected Role Codes (strings)
    roleCodes: {
      type: [String],
      default: [],
    },

    // Selected Role IDs
    roleIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: AppStatic.modelConstants.RoleModel,
      default: [],
    },

    documents: {
      type: [documentSchema],
      default: [],
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },

    createdByType: {
      type: Number,
      enum: [UserType.ADMIN, UserType.COMPANY],
      required: true,
      comment: `${UserType.ADMIN} -> Admin | ${UserType.COMPANY} -> Company`,
    },

    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      default: null,
    },

    isDeleted: {
      type: Number,
      default: 0,
      comment: "0 -> No | 1 -> Yes",
    },
    status: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> Inactive",
    },
  },
  { timestamps: true }
);

export const News = model<newsModelDoc>(
  AppStatic.modelConstants.NewsModel,
  newsSchema
);