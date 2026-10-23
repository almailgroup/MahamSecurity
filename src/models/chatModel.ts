import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ConversationType, MessageType } from "../utils/enum";

export interface ChatMediaItem {
    media: string;
    name: string;
    thumbnail?: string | null;
    caption?: string;
}

export type ChatSystemEventKind = "member_added" | "member_removed" | "member_left";

export interface ChatSystemEvent {
    kind: ChatSystemEventKind;
    actorId: string;
    actorName: string;
    targetIds?: string[];
    targetNames?: string[];
}

export interface ChatMessageData {
    msg: string;
    msgType: number;
    media: ChatMediaItem[];
    latitude?: number | null;
    longitude?: number | null;
    systemEvent?: ChatSystemEvent | null;
}

export interface ChatReplySnapshot {
    _id?: mongoose.Types.ObjectId | string;
    from?: mongoose.Types.ObjectId | string;
    fromName?: string;
    messageData?: ChatMessageData | null;
}

export interface ChatDoc {
    from: mongoose.Types.ObjectId;
    /** Peer user id (direct) or ChatGroup._id (group). */
    to: mongoose.Types.ObjectId;
    commonId: string;
    conversationType: ConversationType | string;
    messageData: ChatMessageData;
    isDeleted: boolean;
    editAt: Date | null;
    replyMsg: ChatReplySnapshot | null;
    replyMsgId: mongoose.Types.ObjectId | null;
    createdAt?: Date;
    updatedAt?: Date;
}

const ChatMediaSchema = new Schema<ChatMediaItem>(
    {
        media: { type: String, required: true },
        name: { type: String, required: true },
        thumbnail: { type: String, default: null },
        caption: { type: String, default: "" },
    },
    { _id: false }
);

const ChatMessageDataSchema = new Schema<ChatMessageData>(
    {
        msg: { type: String, default: "" },
        msgType: { type: Number, enum: MessageType, required: true },
        media: { type: [ChatMediaSchema], default: [] },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
        systemEvent: { type: Schema.Types.Mixed, default: null },
    },
    { _id: false }
);

const ChatSchema = new Schema<ChatDoc>(
    {
        from: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        to: {
            type: Schema.Types.ObjectId,
            required: true,
        },
        commonId: { type: String, required: true, trim: true },
        conversationType: {
            type: String,
            enum: Object.values(ConversationType),
            default: ConversationType.DIRECT,
        },
        messageData: { type: ChatMessageDataSchema, required: true },
        isDeleted: { type: Boolean, default: false },
        editAt: { type: Date, default: null },
        replyMsg: { type: Schema.Types.Mixed, default: null },
        replyMsgId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.ChatModel,
            default: null,
        },
    },
    { timestamps: true }
);

ChatSchema.index({ commonId: 1, createdAt: -1 });
ChatSchema.index({ replyMsgId: 1 });

export const Chat = model<ChatDoc>(AppStatic.modelConstants.ChatModel, ChatSchema);
