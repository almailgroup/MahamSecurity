import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ProfileUpdateStatus, IsSiteTransfer } from "../utils/enum";

export interface ProfileUpdateRequestDoc {
    guardId: mongoose.Schema.Types.ObjectId;
    companyId: mongoose.Schema.Types.ObjectId;
    siteId: mongoose.Schema.Types.ObjectId;
    //userModal Fields
    name?: string;
    email?: string;
    mobile?: string;
    profileImage?: string;
    //guardModal Fields
    gender?: string;
    dateOfBirth?: Date;
    height?: string;
    weight?: string;
    language?: string;
    nationality?: string;
    nationalityId?: mongoose.ObjectId;
    civilId?: string;
    civilIdExpiryDate?: Date;
    passportNumber?: string;
    passportExpiryDate?: Date;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: Date;
    //present address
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

    //permanent address
    permanentAddress: {
        fullAddress: string;
        displayAddress: string;
        country: string;
        state: string;
        city: string;
        street: string;
        zipCode: string;
    };
    permanentAddressCountryId?: mongoose.ObjectId;
    permanentAddressStateId?: mongoose.ObjectId;
    permanentAddressCityId?: mongoose.ObjectId;

    qualification?: string;
    experience?: number;
    //requestStatusModal Fields
    siteStatus: number;
    siteActionedAt: Date | null;
    companyStatus: number;
    companyApprovedBy: mongoose.Schema.Types.ObjectId | null;
    companyActionedAt: Date | null;
    status: number;
    rejectionReason: string | null;
    escalatedAt: Date;
    previousSiteId?: mongoose.Schema.Types.ObjectId | null;
    isSiteTransfer?: number;
    isSiteTransferAt?: Date | null;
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
        siteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        name: { type: String },
        email: { type: String },
        mobile: { type: String },
        profileImage: { type: String },

        gender: {
            type: String,
            enum: ["male", "female", "other"],
        },

        dateOfBirth: { type: Date },
        height: { type: String },
        weight: { type: String },
        language: { type: String },
        nationality: { type: String },
        nationalityId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
        },
        civilId: { type: String },
        civilIdExpiryDate: { type: Date },
        passportNumber: { type: String },
        passportExpiryDate: { type: Date },
        drivingLicence: { type: String },
        drivingLicenceExpiryDate: { type: Date },

        presentAddress: {
            fullAddress: { type: String },
            country: { type: String },
            state: { type: String },
            city: { type: String },
            street: { type: String },
            zipCode: { type: String },
        },
        presentAddressCountryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
        },
        presentAddressStateId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.StateModel,
        },
        presentAddressCityId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CityModel,
        },

        permanentAddress: {
            fullAddress: { type: String },
            country: { type: String },
            state: { type: String },
            city: { type: String },
            street: { type: String },
            zipCode: { type: String },
        },
        permanentAddressCountryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
        },
        permanentAddressStateId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.StateModel,
        },
        permanentAddressCityId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CityModel,
        },

        qualification: { type: String },
        experience: { type: Number },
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
        previousSiteId: {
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
profileUpdateRequestSchema.index({ siteId: 1 });

export const ProfileUpdateRequest = model<ProfileUpdateRequestDoc>(
    AppStatic.modelConstants.ProfileUpdateRequestModel,
    profileUpdateRequestSchema
);
