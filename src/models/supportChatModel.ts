import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { MessageType, UserType } from "../utils/enum";

interface SupportChatSchemaTypes {
    ticketId: mongoose.Schema.Types.ObjectId;
    senderId: mongoose.Schema.Types.ObjectId;
    senderType: number;
    message?: string | null;
    mediaMessage?: Array<string> | null;
    msgType: number;
    isDeleted: number;
}

const supportChatSchema = new Schema<SupportChatSchemaTypes>(
    {
        ticketId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.SupportTicketModel,
            required: true,
        },
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        senderType: { type: Number, enum: UserType },
        message: { type: String },
        mediaMessage: { type: [String] },
        msgType: { type: Number, enum: MessageType },
    
        isDeleted: { type: Number, default: 0 },
    },
    { timestamps: true }
);

supportChatSchema.index({ ticketId: 1, createdAt: -1 });

export const SupportChat = model<SupportChatSchemaTypes>(
    AppStatic.modelConstants.SupportChatModel,
    supportChatSchema
);
