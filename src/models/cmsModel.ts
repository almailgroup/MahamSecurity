import mongoose, { model, Schema } from "mongoose"
import AppStatic from "../utils/common/AppStatic";
import { CmsType } from "../utils/enum";

interface cmsDoc {
    user: mongoose.Types.ObjectId;
    description: string;
    type: number;
}

const cmsSchema = new Schema<cmsDoc>({
    user: {
        type: Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
        required: true
    },
    description: { type: String },
    type: { type: Number,enum: CmsType }
}, { timestamps: true })

export const CmsModel = model<cmsDoc>(AppStatic.modelConstants.CmsModel, cmsSchema)
