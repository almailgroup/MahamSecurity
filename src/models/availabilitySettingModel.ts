import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';
import { Days } from '../utils/enum';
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