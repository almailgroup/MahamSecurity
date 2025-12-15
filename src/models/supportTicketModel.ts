import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { MessageType, SupportTicketStatus, UserType } from "../utils/enum";

interface SupportTicketSchemaTypes {
    userId: mongoose.Schema.Types.ObjectId;
    subject?: string | null;
    message?: string | null;
    mediaMessage?: Array<string> | null;
    status?: number;
    ticketNo?: string | null;
    msgType: number;
    userType: number;
    isDeleted: number;
}

const supportTicketSchema = new Schema<SupportTicketSchemaTypes>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        userType: {
            type: Number,
            enum: UserType,
            required: true,
        },
        subject: { type: String },
        message: { type: String },
        mediaMessage: { type: [String] },
        status: { type: Number, default: SupportTicketStatus.OPEN, enum: SupportTicketStatus },
        ticketNo: { type: String },
        msgType: { type: Number, enum: MessageType },
        isDeleted: { type: Number, default: 0 },
    },
    { timestamps: true }
);

supportTicketSchema.index({ userType: 1 });

export const SupportTicket = model<SupportTicketSchemaTypes>(
    AppStatic.modelConstants.SupportTicketModel,
    supportTicketSchema
);
