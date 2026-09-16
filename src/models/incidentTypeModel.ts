import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface MultiLangTitleDoc {
  en: string;
  hi: string;
  ar: string;
  ur: string;
}

export interface IncidentTypeModelDoc {
  title: MultiLangTitleDoc;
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

const incidentTypeSchema = new Schema<IncidentTypeModelDoc>(
  {
    title: { type: languageSchema, required: true },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
  },
  { timestamps: true }
);

incidentTypeSchema.index({ "title.en": 1 }, { unique: true });

export const IncidentType = model<IncidentTypeModelDoc>(
  AppStatic.modelConstants.IncidentTypeModel,
  incidentTypeSchema
);
