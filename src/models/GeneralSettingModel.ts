import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface generalSettingModelDoc {
    appName: string;
    logo: string;
    lightLogo: string;
    favicon: string;
}

const generalSettingModelSchema = new Schema<generalSettingModelDoc>({
    appName: { type: String },
    logo: { type: String },
    lightLogo: { type: String },
    favicon: { type: String },
}, { timestamps: true })

export const GeneralSetting = model<generalSettingModelDoc>(AppStatic.modelConstants.GeneralSettingModel, generalSettingModelSchema)