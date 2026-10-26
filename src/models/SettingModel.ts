import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { SettingType } from "../utils/enum";
export interface Setting extends Document {
    companyId?: string;
    type: number;
    isDeleted: number;
    earlyCheckInTime: number;
    autoCheckoutAfterShiftMinutes: number;
    profileUpdateThreshold: number;
    accountDeleteThreshold: number;
    /** Minutes before a site-pending leave escalates to company (default 2880 = 48 hours). */
    leaveEscalationThreshold: number;
    /** Minutes before a site-pending attendance approval escalates to company (default 2880 = 48 hours). */
    attendanceApprovalEscalationThreshold: number;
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
    /** Minutes allowed to upload a selfie after the warning notification. */
    selfieWarningUploadMinutes: number;
    /** Minutes to wait before company / site supervisor can send another reminder to the same employee. */
    selfieReminderResendCooldownMinutes: number;
    /**
     * Minutes after assignment before a reminder notification is sent to the
     * assigned user if they have not yet responded to the incident (default 1440 = 24 h).
     */
    incidentReminderMinutes: number;
    /**
     * Minutes after assignment before an unresponsive assignee is automatically
     * removed from the incident and the company is notified to reassign (default 2880 = 48 h).
     */
    incidentAutoUnassignMinutes: number;
    /** Default: whether newly created guards may self-return assigned assets. */
    guardAssetReturnEnabled: boolean;
    /** Default: whether newly created guards can view their leave policy. */
    guardLeavePolicyVisible: boolean;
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
        earlyCheckInTime: {
            type: Number,
            default: 30,
        },
        autoCheckoutAfterShiftMinutes: {
            type: Number,
            default: 120,
        },
        profileUpdateThreshold: {
            type: Number,
            default: 2880,
        },
        accountDeleteThreshold: {
            type: Number,
            default: 2880,
        },
        leaveEscalationThreshold: {
            type: Number,
            default: 2880,
        },
        attendanceApprovalEscalationThreshold: {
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
        selfieWarningUploadMinutes: {
            type: Number,
            default: 15,
            min: 1,
            max: 120,
        },
        selfieReminderResendCooldownMinutes: {
            type: Number,
            default: 30,
            min: 1,
            max: 1440,
        },
        incidentReminderMinutes: {
            type: Number,
            default: 1440,
            min: 15,
        },
        incidentAutoUnassignMinutes: {
            type: Number,
            default: 2880,
            min: 60,
        },
        guardAssetReturnEnabled: {
            type: Boolean,
            default: false,
        },
        guardLeavePolicyVisible: {
            type: Boolean,
            default: false,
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
