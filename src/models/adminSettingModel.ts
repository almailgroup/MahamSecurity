import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface AdminSetting {
    supportTicketReminderInterval: number;
    supportTicketEscalationInterval: number;
    createdAt?: Date;
    updatedAt?: Date;
}

const adminSettingSchema = new Schema<AdminSetting>(
    {
        supportTicketReminderInterval: {
            type: Number,
            required: true,
            default: 1440,
            min: 5,
            max: 10080,
        },
        supportTicketEscalationInterval: {
            type: Number,
            required: true,
            default: 2880,
            min: 5,
            max: 10080,
        },
    },
    { timestamps: true }
);

export const AdminSetting = model<AdminSetting>(
    AppStatic.modelConstants.AdminSettingModel,
    adminSettingSchema
);
