import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { CmsType } from "../utils/enum";

interface cmsDoc {
    user: mongoose.Types.ObjectId;
    description: string;
    type: number;
    en: { description: string };
    ar: { description: string };
    hi: { description: string };
    ur: { description: string };
}

const cmsSchema = new Schema<cmsDoc>(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        description: { type: String },
        type: { type: Number, enum: CmsType },
        en: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        ar: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        hi: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        ur: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
    },
    { timestamps: true }
);

export const CmsModel = model<cmsDoc>(AppStatic.modelConstants.CmsModel, cmsSchema);
