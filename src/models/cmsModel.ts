import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { CmsType } from "../utils/enum";

const CMS_DESCRIPTION_MAX = 5000;

const cmsPlainTextLength = (value: string) =>
    String(value || "")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .trim().length;

const cmsDescriptionField = () => ({
    type: String,
    validate: {
        validator(value: string) {
            if (!value) return true;
            return cmsPlainTextLength(value) <= CMS_DESCRIPTION_MAX;
        },
        message: "Description must not exceed 5000 characters.",
    },
});

interface cmsDoc {
    user: mongoose.Types.ObjectId;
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
        type: { type: Number, enum: CmsType },
        en: { description: cmsDescriptionField() },
        ar: { description: cmsDescriptionField() },
        hi: { description: cmsDescriptionField() },
        ur: { description: cmsDescriptionField() },
    },
    { timestamps: true }
);

export const CmsModel = model<cmsDoc>(AppStatic.modelConstants.CmsModel, cmsSchema);
