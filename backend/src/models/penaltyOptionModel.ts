import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface MultiLangTitleDoc {
  en: string;
  hi: string;
  ar: string;
  ur: string;
}

export interface PenaltyOptionModelDoc {
  title: MultiLangTitleDoc;
  amount?: number | null;
  isActive: number;
}

const languageSchema = new Schema<MultiLangTitleDoc>(
  {
    en: { type: String, required: true, trim: true },
    hi: { type: String, required: true, trim: true },
    ar: { type: String, required: true, trim: true },
    ur: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const penaltyOptionSchema = new Schema<PenaltyOptionModelDoc>(
  {
    title: { type: languageSchema, required: true },
    amount: { type: Number, required: false, default: null, min: 0 },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
  },
  { timestamps: true }
);

penaltyOptionSchema.index({ "title.en": 1 }, { unique: true });

export const PenaltyOption = model<PenaltyOptionModelDoc>(
  AppStatic.modelConstants.PenaltyOptionModel,
  penaltyOptionSchema
);
