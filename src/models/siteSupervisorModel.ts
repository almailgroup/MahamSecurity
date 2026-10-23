import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface siteSupervisorModelDoc {
    user: mongoose.ObjectId;
    addedBy?: mongoose.ObjectId;
    companyId: mongoose.ObjectId;
    siteManagementIds: mongoose.ObjectId[];
    supervisorNumber?: string | null;
    gender: string;
    dateOfBirth: Date;
    height?: string;
    weight?: string;
    joinDate: Date;
    notes?: string;
    nationality: mongoose.ObjectId;
    civilId?: string | null;
    civilIdExpiryDate?: Date | null;
    passportNumber?: string | null;
    passportExpiryDate?: Date | null;
    drivingLicence?: string | null;
    drivingLicenceExpiryDate?: Date | null;
    presentAddress?: {
        fullAddress?: string;
        country?: string;
        state?: string;
        city?: string;
        street?: string;
        zipCode?: string;
    } | null;
    presentAddressCountryId?: mongoose.ObjectId | null;
    presentAddressStateId?: mongoose.ObjectId | null;
    presentAddressCityId?: mongoose.ObjectId | null;
    isPresentSameAsPermanent?: boolean;
    qualification?: string | null;
    experience?: number | null;
    leavePolicyId?: mongoose.ObjectId | null;
    activeLeaveAssignmentId?: mongoose.ObjectId | null;
    /** Recurring week-off days: 0=Sunday … 6=Saturday */
    weekOffDays?: number[];
}

const siteSupervisorModelSchema = new Schema<siteSupervisorModelDoc>(
    {
        user: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        addedBy: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        companyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        siteManagementIds: {
            type: [{ type: mongoose.Types.ObjectId, ref: AppStatic.modelConstants.UserModel }],
            default: [],
        },
        supervisorNumber: { type: String, trim: true, default: null },
        gender: {
            type: String,
            enum: ["male", "female", "other"],
            required: true,
        },
        dateOfBirth: { type: Date, required: true },
        height: { type: String },
        weight: { type: String },
        joinDate: { type: Date, required: true },
        notes: { type: String },
        nationality: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
            required: true,
        },
        civilId: { type: String, default: null },
        civilIdExpiryDate: { type: Date, default: null },
        passportNumber: { type: String, default: null },
        passportExpiryDate: { type: Date, default: null },
        drivingLicence: { type: String, default: null },
        drivingLicenceExpiryDate: { type: Date, default: null },
        presentAddress: {
            type: {
                fullAddress: { type: String },
                country: { type: String },
                state: { type: String },
                city: { type: String },
                street: { type: String },
                zipCode: { type: String },
            },
            _id: false,
        },
        presentAddressCountryId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
            default: null,
        },
        presentAddressStateId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.StateModel,
            default: null,
        },
        presentAddressCityId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CityModel,
            default: null,
        },
        isPresentSameAsPermanent: { type: Boolean, default: false },
        qualification: { type: String, default: null },
        experience: { type: Number, default: null },
        leavePolicyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyLeavePolicyModel,
            default: null,
        },
        activeLeaveAssignmentId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            default: null,
        },
        weekOffDays: {
            type: [Number],
            default: [],
            validate: {
                validator: function (arr: number[]) {
                    return (
                        arr.every((v) => Number.isInteger(v) && v >= 0 && v <= 6) &&
                        arr.length === new Set(arr).size &&
                        arr.length <= 5
                    );
                },
                message: "weekOffDays must contain unique integers between 0 and 6 only",
            },
        },
    },
    { timestamps: true }
);

siteSupervisorModelSchema.index({ user: 1 }, { unique: true });
siteSupervisorModelSchema.index({ companyId: 1, supervisorNumber: 1 });
siteSupervisorModelSchema.index({ siteManagementIds: 1 });

export const SiteSupervisor = model<siteSupervisorModelDoc>(
    AppStatic.modelConstants.SiteSupervisorModel,
    siteSupervisorModelSchema
);
