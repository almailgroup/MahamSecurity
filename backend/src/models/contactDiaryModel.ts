import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface contactDiaryModelDoc {
    name: string;
    email: string;
    mobile: string;
    subject: string;
    message: string;
    isActive: number;
    isDeleted: number;
}

const contactDiaryModelSchema = new Schema<contactDiaryModelDoc>(
    {
        name: { type: String },
        email: { type: String, trim: true, lowercase: true },
        mobile: { type: String },
        subject: { type: String },
        message: { type: String },
        isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> In-Active" },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const ContactDiary = model<contactDiaryModelDoc>(
    AppStatic.modelConstants.ContactDiaryModel,
    contactDiaryModelSchema
);
