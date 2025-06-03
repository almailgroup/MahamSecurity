import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';

export interface TaxSlab {
    slab: {
        from: number;  // e.g., 400001
        to: number | null;  // null means "no upper limit"
    };
    rate: number;  // e.g., 5
}

export interface TaxSetting extends Document {
    company: mongoose.Types.ObjectId;
    taxSlabs: TaxSlab[];
    countryId: mongoose.ObjectId;
    isDeleted: number;
}

const taxSlabSchema: Schema = new Schema({
    slab: {
        from: {
            type: Number,
            required: true,
        },
        to: {
            type: Number,
            required: false, // Allow null for "above" ranges
        }
    },
    rate: {
        type: Number,
        required: true,
    },
});

const taxSettingSchema: Schema = new Schema(
    {
        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        taxSlabs: [taxSlabSchema],
        isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
        countryId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CountriesModel,
        },
    },
    {
        timestamps: true,
    }
);

export const TaxSetting = model<TaxSetting>(
    AppStatic.modelConstants.taxSettingModal,
    taxSettingSchema
);
