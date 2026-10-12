import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ProfileUpdateStatus, IsSiteTransfer } from "../utils/enum";

export interface FieldChange<T = unknown> {
    currentValue?: T | null;
    requestedValue?: T | null;
}

export interface AddressFields {
    fullAddress?: string;
    country?: string;
    state?: string;
    city?: string;
}

const stringFieldChangeSchema = {
    currentValue: { type: String },
    requestedValue: { type: String },
};

const dateFieldChangeSchema = {
    currentValue: { type: Date },
    requestedValue: { type: Date },
};

const numberFieldChangeSchema = {
    currentValue: { type: Number },
    requestedValue: { type: Number },
};

const objectIdFieldChangeSchema = (ref: string) => ({
    currentValue: {
        type: mongoose.Schema.Types.ObjectId,
        ref,
    },
    requestedValue: {
        type: mongoose.Schema.Types.ObjectId,
        ref,
    },
});

const presentAddressValueSchema = {
    fullAddress: { type: String },
    country: { type: String },
    state: { type: String },
    city: { type: String },
};

const permanentAddressValueSchema = {
    fullAddress: { type: String },
    country: { type: String },
    state: { type: String },
    city: { type: String },
};

const addressFieldChangeSchema = (valueSchema: Record<string, unknown>) => ({
    currentValue: { type: mongoose.Schema.Types.Mixed },
    requestedValue: valueSchema,
});

export interface ProfileUpdateRequestDoc {
    guardId: mongoose.Schema.Types.ObjectId;
    companyId: mongoose.Schema.Types.ObjectId;
    siteManagementId: mongoose.Schema.Types.ObjectId;
    siteSupervisorIds: mongoose.Types.ObjectId[];
    name?: FieldChange<string>;
    email?: FieldChange<string>;
    mobile?: FieldChange<string>;
    profileImage?: FieldChange<string>;
    gender?: FieldChange<string>;
    dateOfBirth?: FieldChange<Date>;
    height?: FieldChange<string>;
    weight?: FieldChange<string>;
    nationality?: FieldChange<string>;
    nationalityId?: FieldChange<mongoose.ObjectId>;
    civilId?: FieldChange<string>;
    civilIdExpiryDate?: FieldChange<Date>;
    passportNumber?: FieldChange<string>;
    passportExpiryDate?: FieldChange<Date>;
    drivingLicence?: FieldChange<string>;
    drivingLicenceExpiryDate?: FieldChange<Date>;
    presentAddress?: FieldChange<AddressFields>;
    presentAddressCountryId?: FieldChange<mongoose.ObjectId>;
    presentAddressStateId?: FieldChange<mongoose.ObjectId>;
    presentAddressCityId?: FieldChange<mongoose.ObjectId>;
    permanentAddress?: FieldChange<AddressFields>;
    permanentAddressCountryId?: FieldChange<mongoose.ObjectId>;
    permanentAddressStateId?: FieldChange<mongoose.ObjectId>;
    permanentAddressCityId?: FieldChange<mongoose.ObjectId>;
    qualification?: FieldChange<string>;
    experience?: FieldChange<number>;
    /** Site Supervisor action status */
    siteStatus: number;
    siteActionedAt: Date | null;
    companyStatus: number;
    companyApprovedBy: mongoose.Schema.Types.ObjectId | null;
    companyActionedAt: Date | null;
    status: number;
    rejectionReason: string | null;
    escalatedAt: Date;
    previousSiteManagementId?: mongoose.Schema.Types.ObjectId | null;
    isSiteTransfer?: number;
    isSiteTransferAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

const profileUpdateRequestSchema = new Schema<ProfileUpdateRequestDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        siteSupervisorIds: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: AppStatic.modelConstants.UserModel,
                },
            ],
            default: [],
        },
        name: stringFieldChangeSchema,
        email: stringFieldChangeSchema,
        mobile: stringFieldChangeSchema,
        profileImage: stringFieldChangeSchema,
        gender: {
            currentValue: {
                type: String,
                enum: ["male", "female", "other"],
            },
            requestedValue: {
                type: String,
                enum: ["male", "female", "other"],
            },
        },
        dateOfBirth: dateFieldChangeSchema,
        height: stringFieldChangeSchema,
        weight: stringFieldChangeSchema,
        nationality: stringFieldChangeSchema,
        nationalityId: objectIdFieldChangeSchema(AppStatic.modelConstants.CountriesModel),
        civilId: stringFieldChangeSchema,
        civilIdExpiryDate: dateFieldChangeSchema,
        passportNumber: stringFieldChangeSchema,
        passportExpiryDate: dateFieldChangeSchema,
        drivingLicence: stringFieldChangeSchema,
        drivingLicenceExpiryDate: dateFieldChangeSchema,
        presentAddress: addressFieldChangeSchema(presentAddressValueSchema),
        presentAddressCountryId: objectIdFieldChangeSchema(AppStatic.modelConstants.CountriesModel),
        presentAddressStateId: objectIdFieldChangeSchema(AppStatic.modelConstants.StateModel),
        presentAddressCityId: objectIdFieldChangeSchema(AppStatic.modelConstants.CityModel),
        permanentAddress: addressFieldChangeSchema(permanentAddressValueSchema),
        permanentAddressCountryId: objectIdFieldChangeSchema(AppStatic.modelConstants.CountriesModel),
        permanentAddressStateId: objectIdFieldChangeSchema(AppStatic.modelConstants.StateModel),
        permanentAddressCityId: objectIdFieldChangeSchema(AppStatic.modelConstants.CityModel),
        qualification: stringFieldChangeSchema,
        experience: numberFieldChangeSchema,
        siteStatus: {
            type: Number,
            enum: ProfileUpdateStatus,
            default: ProfileUpdateStatus.PENDING,
        },
        siteActionedAt: { type: Date, default: null },
        companyStatus: {
            type: Number,
            enum: ProfileUpdateStatus,
            default: ProfileUpdateStatus.PENDING,
        },
        companyApprovedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        companyActionedAt: { type: Date, default: null },
        status: {
            type: Number,
            enum: ProfileUpdateStatus,
            default: ProfileUpdateStatus.PENDING,
        },
        rejectionReason: { type: String, default: null },
        escalatedAt: { type: Date, default: null },
        previousSiteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        isSiteTransfer: {
            type: Number,
            enum: IsSiteTransfer,
            default: IsSiteTransfer.NO,
        },
        isSiteTransferAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

profileUpdateRequestSchema.index({ guardId: 1 });
profileUpdateRequestSchema.index({ companyId: 1 });
profileUpdateRequestSchema.index({ siteManagementId: 1, siteStatus: 1 });
profileUpdateRequestSchema.index({ siteSupervisorIds: 1, siteStatus: 1 });

export const ProfileUpdateRequest = model<ProfileUpdateRequestDoc>(
    AppStatic.modelConstants.ProfileUpdateRequestModel,
    profileUpdateRequestSchema
);
