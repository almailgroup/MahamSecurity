import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface DeliveryTypeTitleDoc {
    en: string;
    hi: string;
    ar: string;
    ur: string;
}

export interface DeliveryTypeModelDoc {
    companyId: mongoose.Types.ObjectId;
    title: DeliveryTypeTitleDoc;
    isActive: number;
    isDeleted: number;
}

const languageSchema = new Schema<DeliveryTypeTitleDoc>(
    {
        en: { type: String, required: true, trim: true },
        hi: { type: String, required: true, trim: true },
        ar: { type: String, required: true, trim: true },
        ur: { type: String, required: true, trim: true },
    },
    { _id: false }
);

const deliveryTypeSchema = new Schema<DeliveryTypeModelDoc>(
    {
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
            index: true,
        },
        title: { type: languageSchema, required: true },
        isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

deliveryTypeSchema.index(
    { companyId: 1, "title.en": 1 },
    {
        unique: true,
        partialFilterExpression: { isDeleted: 0 },
        collation: { locale: "en", strength: 2 },
    }
);

export const DeliveryType = model<DeliveryTypeModelDoc>(
    AppStatic.modelConstants.DeliveryTypeModel,
    deliveryTypeSchema
);
