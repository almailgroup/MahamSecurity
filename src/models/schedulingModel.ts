import mongoose, { Schema, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';

interface schedulingModelDoc {
    companyId: mongoose.ObjectId;
    shiftId: mongoose.ObjectId;
    guardId: mongoose.ObjectId;
    siteId: mongoose.ObjectId;
    assignedBy: mongoose.ObjectId;
    fromDate: Date;
    toDate: Date;
    isActive?: boolean;
}

const schedulingModelSchema = new Schema<schedulingModelDoc>(
    {
        companyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        shiftId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.ShiftingModel,
            required: true,
        },
        guardId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        siteId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        assignedBy: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        fromDate: { type: Date, required: true },
        toDate: { type: Date, required: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export const Scheduling = model<schedulingModelDoc>(
    AppStatic.modelConstants.SchedulingModel,
    schedulingModelSchema
);
