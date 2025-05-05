import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface EmailSmtpSettingDoc {
    senderName: string;
    senderEmail: string;
    smtpDriver: string;
    smtpHost: string;
    smtpUsername: string;
    smtpPassword: string;
    smtpEncryption: string;
    smptPort: number;
}

const emailSmptSettingModelSchema = new Schema<EmailSmtpSettingDoc>({
    senderName: { type: String },
    senderEmail: { type: String, trim: true, lowercase: true },
    smtpDriver: { type: String },
    smtpHost: { type: String },
    smtpUsername: { type: String },
    smtpPassword: { type: String },
    smtpEncryption: { type: String },
    smptPort: { type: Number },

}, { timestamps: true })

export const EmailSmtpSetting = model<EmailSmtpSettingDoc>(AppStatic.modelConstants.EmailSmtpSettingModel, emailSmptSettingModelSchema)