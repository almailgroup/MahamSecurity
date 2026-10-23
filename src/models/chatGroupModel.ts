import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface ChatGroupDoc {
    name: string;
    image: string | null;
    description: string | null;
    createdBy: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId | null;
    commonId: string;
    isDeleted: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const ChatGroupSchema = new Schema<ChatGroupDoc>(
    {
        name: { type: String, required: true, trim: true },
        image: { type: String, default: null },
        description: { type: String, default: null, trim: true },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            default: null,
        },
        commonId: { type: String, required: true, trim: true, unique: true },
        isDeleted: { type: Boolean, default: false },
    },
    { timestamps: true }
);

ChatGroupSchema.index({ createdBy: 1, isDeleted: 1 });
ChatGroupSchema.index({ companyId: 1, isDeleted: 1 });

export const ChatGroup = model<ChatGroupDoc>(
    AppStatic.modelConstants.ChatGroupModel,
    ChatGroupSchema
);
