import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface guardModelDoc {
    user: mongoose.ObjectId;
    addedBy?: mongoose.ObjectId;
    gender: string;
    dateOfBirth: Date;
    height: string;
    weight: string;
    language: string;
    guardType: mongoose.ObjectId;
    joinDate: Date;
    notes: string;
    guardNumber: string;    
    nationality: mongoose.ObjectId;
    civilId?: string;
    civilIdExpiryDate?: Date;
    passportNumber: string;
    passportExpiryDate: Date;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: Date;
    presentAddress?: {
        fullAddress?: string;
        country?: string;
        state?: string;
        city?: string;
        street?: string;
        zipCode?: string;
    };
    presentAddressCountryId?: mongoose.ObjectId;
    presentAddressStateId?: mongoose.ObjectId;
    presentAddressCityId?: mongoose.ObjectId;
    isPresentSameAsPermanent?: boolean;
    qualification?: string;
    experience?: number;
    /** Optional default/home Site Management assignment at time of guard creation */
    siteManagementId?: mongoose.ObjectId;
    leavePolicyId?: mongoose.ObjectId;
    activeLeaveAssignmentId?: mongoose.ObjectId | null;
    /** Recurring week-off days: 0=Sunday … 6=Saturday */
    weekOffDays?: number[];
    /** Whether this guard may self-return assigned assets (company default seeded on create). */
    assetReturnEnabled?: boolean;
    companyId?: mongoose.ObjectId;
}

const guardModelSchema = new Schema<guardModelDoc>(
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
        gender: {
            type: String,
            enum: ["male", "female", "other"],
            required: true
        },
        dateOfBirth: {
            type: Date,
            required: true
        },
        height: { type: String },
        weight: { type: String },
        language: { type: String },
        guardType: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardTypeModel,
        },
        joinDate: {
            type: Date,
            required: true
        },
        notes: { type: String },
        guardNumber: {
            type: String,
            required: true,
            trim: true,
        },
        nationality: {
            type: mongoose.Types.ObjectId,
            ref : AppStatic.modelConstants.CountriesModel,
            required: true,
        },
        civilId: { type: String },
        civilIdExpiryDate: { type: Date },
        passportNumber: {
            type: String,
            default: null,
        },
        passportExpiryDate: {
            type: Date,
            default: null,
        },
        drivingLicence: { type: String },
        drivingLicenceExpiryDate: { type: Date },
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
        isPresentSameAsPermanent: {
            type: Boolean,
            default: false,
        },
        qualification: { type: String },
        experience: { type: Number },
        siteManagementId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        companyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        leavePolicyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyLeavePolicyModel,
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
                message:
                    "weekOffDays must contain unique integers between 0 and 6 only",
            },
        },
        assetReturnEnabled: {
            type: Boolean,
            default: false,
        },
    },
    
    { timestamps: true }
);

guardModelSchema.index({ user: 1 });
guardModelSchema.index({ guardType: 1 });
guardModelSchema.index({ siteManagementId: 1 });

export const Guard = model<guardModelDoc>(AppStatic.modelConstants.GuardModel, guardModelSchema);
