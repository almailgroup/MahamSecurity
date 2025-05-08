import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface dateFormatModelDoc {
    format: string; // E.g. "May 05,2025", "25-05-05"
    isActive: number;
    isDeleted: number;
}

const dateFormatModelSchema = new Schema<dateFormatModelDoc>({
    format: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true });

export const DateFormat = model<dateFormatModelDoc>(AppStatic.modelConstants.DateFormatModel, dateFormatModelSchema);

export async function insertDateFormats() {
 
  const count = await DateFormat.countDocuments();
  if (count > 0) {
    // console.log(`Date formats already exist (${count}). Skipping.`);
    return
  }

  const formats = [
    "MMMM DD, YYYY",    // May 05, 2025
    "DD-MM-YY",         // 05-05-25
    "DD-MM-YYYY",       // 05-05-2025
    "MM-DD-YYYY",       // 05-05-2025
    "YYYY-MM-DD",       // 2025-05-05
    "DD/MM/YYYY",       // 05/05/2025
    "MM/DD/YYYY",       // 05/05/2025
    "ddd, MMM D, YYYY", // Mon, May 5, 2025
    "D MMM YYYY",       // 5 May 2025
  ];

  const docs = formats.map(format => ({
    format,
    isActive: 1,
    isDeleted: 0,
  }));

  await DateFormat.insertMany(docs);
//   console.log("Date formats inserted successfully.");
}