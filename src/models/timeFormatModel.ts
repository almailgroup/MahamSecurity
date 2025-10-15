import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface timeFormatModelDoc {
  format: string; // E.g. "10:07 AM", "10:07", "10:07 am"
  isActive: number;
  isDeleted: number;
}

const timeFormatModelSchema = new Schema<timeFormatModelDoc>(
  {
    format: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> In-Active" },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
  },
  { timestamps: true }
);

export const TimeFormat = model<timeFormatModelDoc>(
  AppStatic.modelConstants.TimeFormatModel,
  timeFormatModelSchema
);

export async function insertTimeFormats() {
  const existingCount = await TimeFormat.countDocuments();
  if (existingCount > 0) {
    // console.log(`Time formats already exist (${existingCount}). Skipping.`);
    return;
  }

  const formats = [
    "h:mm A",
    "hh:mm A",
    "H:mm",
    "HH:mm",
    "h:mm a",
    "hh:mm a",
    "h:mm:ss A",
    "HH:mm:ss",
  ];

  const docs = formats.map((format) => ({
    format,
    isActive: 1,
    isDeleted: 0,
  }));

  await TimeFormat.insertMany(docs);
  //   console.log("Time formats inserted successfully.");
}
