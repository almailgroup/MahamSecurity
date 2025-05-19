import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';

export enum Days {
    SUNDAY = 0,
    MONDAY = 1,
    TUESDAY = 2,
    WEDNESDAY = 3,
    THURSDAY = 4,
    FRIDAY = 5,
    SATURDAY = 6
}

export interface AvailabilitySetting extends Document {
    user: mongoose.Types.ObjectId;
    days: Days[];
    createdAt: Date;
    updatedAt: Date;
}

const AvailabilitySettingSchema: Schema = new Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        days: {
            type: [Number],
            enum: Object.values(Days),
        }
    },
    {
        timestamps: true
    }
);

export const AvailabilitySetting = model<AvailabilitySetting>(AppStatic.modelConstants.AvailabilitySettingModal, AvailabilitySettingSchema); 