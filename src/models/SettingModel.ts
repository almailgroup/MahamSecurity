import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { SettingType } from "../utils/enum";
export interface Setting extends Document {
    companyId?: string;
    type: number;
    days: number;
    isDeleted: number;
    lateCheckInTime: number;
    earlyCheckInTime: number;
    earlyCheckOutTime: number;
    autoCheckoutAfterShiftMinutes: number;
    profileUpdateThreshold: number;
    supportTicketReminderInterval: number;
    supportTicketEscalationInterval: number;
    complaintReminderMinutes: number;
    complaintEscalationMinutes: number;
    /** Minutes between pending leave reminder notifications (default 1440 = 24 hours). */
    leavePendingReminderIntervalMinutes: number;
    guardOneTimeTaskReminderMinutes: number;
    guardDailyTaskReminderMinutes: number;
    guardWeeklyTaskReminderMinutes: number;
    siteOneTimeTaskReminderMinutes: number;
    siteDailyTaskReminderMinutes: number;
    siteWeeklyTaskReminderMinutes: number;
    /** Whether selfie reminders are enabled company-wide. */
    selfieReminderEnabled: boolean;
    /** How many random mid-shift selfie reminders per checked-in shift (0 = off). */
    selfieReminderCount: number;
    /** Minutes after a reminder send before upload is closed and row becomes missed. */
    selfieActionTimeoutMinutes: number;
}

const SettingSchema: Schema = new Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        type: {
            type: Number,
            enum: SettingType,
        },
        days: {
            type: Number,
        },
        lateCheckInTime: {
            type: Number,
            default: 15,
        },
        earlyCheckInTime: {
            type: Number,
            default: 30,
        },
        earlyCheckOutTime: {
            type: Number,
            default: 15,
        },
        autoCheckoutAfterShiftMinutes: {
            type: Number,
            default: 120,
        },
        profileUpdateThreshold: {
            type: Number,
            default: 2880,
        },
        supportTicketReminderInterval: {
            type: Number,
            default: 1440,
        },
        supportTicketEscalationInterval: {
            type: Number,
            default: 2880,
        },
        complaintReminderMinutes: {
            type: Number,
            default: 1440,
        },
        complaintEscalationMinutes: {
            type: Number,
            default: 2880,
        },
        leavePendingReminderIntervalMinutes: {
            type: Number,
            default: 1440,
            min: 1,
        },
        guardOneTimeTaskReminderMinutes: {
            type: Number,
            default: 60,
        },
        guardDailyTaskReminderMinutes: {
            type: Number,
            default: 60,
        },
        guardWeeklyTaskReminderMinutes: {
            type: Number,
            default: 1440,
        },
        siteOneTimeTaskReminderMinutes: {
            type: Number,
            default: 360,
        },
        siteDailyTaskReminderMinutes: {
            type: Number,
            default: 360,
        },
        siteWeeklyTaskReminderMinutes: {
            type: Number,
            default: 360,
        },
        selfieReminderEnabled: {
            type: Boolean,
            default: false,
        },
        selfieReminderCount: {
            type: Number,
            default: 0,
            min: 0,
            max: 20,
        },
        selfieActionTimeoutMinutes: {
            type: Number,
            default: 15,
            min: 1,
            max: 120,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    {
        timestamps: true,
    }
);

export const CompnaySetting = model<Setting>(
    AppStatic.modelConstants.CompnaySetting,
    SettingSchema
);
