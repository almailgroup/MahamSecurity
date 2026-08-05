import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface ILanguage {
  en: string;
  hi: string;
  ar: string;
  ur: string;
}

export interface IPolicyTemplate extends Document {
  title: ILanguage;
  policyCode: string;
  isDeleted: number;
  createdAt: Date;
  updatedAt: Date;
}

const languageSchema = new Schema<ILanguage>(
  {
    en: { type: String, required: true, trim: true },
    hi: { type: String, required: true, trim: true },
    ar: { type: String, required: true, trim: true },
    ur: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const policyTemplateSchema = new Schema<IPolicyTemplate>(
  {
    title: {
      type: languageSchema,
      required: true,
    },
    policyCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    isDeleted: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const PolicyTemplate = model<IPolicyTemplate>(
  AppStatic.modelConstants.PolicyTemplateModel,
  policyTemplateSchema
);
