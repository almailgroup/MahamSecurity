import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
    DeliveryActivityAction,
    DeliveryOrigin,
    DeliveryStatus,
    UserType,
} from "../utils/enum";

export interface DeliveryDocument {
    name: string;
    description: string;
    type: string;
    fileUrl: string;
    size: string;
    thumbnail?: string | null;
}

export interface DeliveryActivity {
    action: DeliveryActivityAction;
    actorId: mongoose.Types.ObjectId;
    actorType: UserType;
    comment: string;
    documents: DeliveryDocument[];
    createdAt?: Date;
    updatedAt?: Date;
}

export interface deliveryModelDoc {
    companyId: mongoose.Types.ObjectId;
    siteManagementId: mongoose.Types.ObjectId;
    guardId?: mongoose.Types.ObjectId | null;
    createdById: mongoose.Types.ObjectId;
    createdByType: UserType;
    origin: DeliveryOrigin;
    deliveryType: mongoose.Types.ObjectId;
    status: DeliveryStatus;
    comment: string;
    expectedAt?: Date | null;
    documents: DeliveryDocument[];
    activities: DeliveryActivity[];
    lastRemindedAt?: Date | null;
    reminderCount: number;
    closedBy?: mongoose.Types.ObjectId | null;
    closedAt?: Date | null;
    isDeleted: number;
}

const deliveryDocumentSchema = new Schema<DeliveryDocument>(
    {
        name: { type: String, trim: true, default: "" },
        description: { type: String, trim: true, default: "" },
        type: { type: String, trim: true, default: "" },
        fileUrl: { type: String, required: true, trim: true },
        size: { type: String, trim: true, default: "" },
        thumbnail: { type: String, required: false, default: null, trim: true },
    },
    { _id: false }
);

const deliveryActivitySchema = new Schema<DeliveryActivity>(
    {
        action: { type: Number, enum: DeliveryActivityAction, required: true },
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        actorType: { type: Number, enum: UserType, required: true },
        comment: { type: String, trim: true, default: "" },
        documents: { type: [deliveryDocumentSchema], default: [] },
    },
    { timestamps: true }
);

const deliverySchema = new Schema<deliveryModelDoc>(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },
        createdById: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        createdByType: {
            type: Number,
            enum: [UserType.GUARD, UserType.SITE_MANAGEMENT],
            required: true,
        },
        origin: { type: Number, enum: DeliveryOrigin, required: true },
        deliveryType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.DeliveryTypeModel,
            required: true,
            index: true,
        },   
        status: { type: Number, enum: DeliveryStatus, required: true, index: true },
        comment: { type: String, trim: true, default: "" },
        expectedAt: { type: Date, default: null },
        documents: { type: [deliveryDocumentSchema], default: [] },
        activities: { type: [deliveryActivitySchema], default: [] },
        lastRemindedAt: { type: Date, default: null },
        reminderCount: { type: Number, default: 0 },
        closedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        closedAt: { type: Date, default: null },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

deliverySchema.index({ siteManagementId: 1, status: 1, isDeleted: 1 });
deliverySchema.index({ companyId: 1, status: 1, isDeleted: 1 });

export const Delivery = model<deliveryModelDoc>(
    AppStatic.modelConstants.DeliveryModel,
    deliverySchema
);
