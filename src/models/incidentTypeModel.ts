import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface IncidentTypeModelDoc {
  title: string;
  isActive: number;
}

const incidentTypeSchema = new Schema<IncidentTypeModelDoc>(
  {
    title: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
  },
  { timestamps: true }
);

incidentTypeSchema.index({ title: 1 }, { unique: true });

export const IncidentType = model<IncidentTypeModelDoc>(
  AppStatic.modelConstants.IncidentTypeModel,
  incidentTypeSchema
);
