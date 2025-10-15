import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface EmailSmtpSettingDoc {
    company: mongoose.ObjectId;
    senderName: string;
    senderEmail: string;
    smtpDriver: string;
    smtpHost: string;
    smtpUsername: string;
    smtpPassword: string;
    smtpEncryption: string;
    smtpPort: number;
    isActive: number;
    isDeleted: number;
}

const emailSmptSettingModelSchema = new Schema<EmailSmtpSettingDoc>(
    {
        company: { type: mongoose.Types.ObjectId, ref: AppStatic.modelConstants.UserModel },
        senderName: { type: String },
        senderEmail: { type: String, trim: true, lowercase: true },
        smtpDriver: { type: String },
        smtpHost: { type: String },
        smtpUsername: { type: String },
        smtpPassword: { type: String },
        smtpEncryption: { type: String },
        smtpPort: { type: Number },
        isActive: { type: Number, default: 1 },
        isDeleted: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export const EmailSmtpSetting = model<EmailSmtpSettingDoc>(
    AppStatic.modelConstants.EmailSmtpSettingModel,
    emailSmptSettingModelSchema
);
