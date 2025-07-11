import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';
import { Days, SettingType } from '../utils/enum';
export interface Setting extends Document {
    type: number;
    days: number;
    isDeleted: number;
}

const SettingSchema: Schema = new Schema(
    {
        type: {
            type: Number,
            enum: SettingType,
        },
        days: {
            type: Number,
        },
        isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
    },
    {
        timestamps: true
    }
);

export const AdminSetting = model<Setting>(AppStatic.modelConstants.AdminSetting, SettingSchema); 