import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ConversationType } from "../utils/enum";

export interface InboxDoc {
    from: mongoose.Types.ObjectId;
    /** Peer user id (direct) or ChatGroup._id (group). */
    to: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId | null;
    commonId: string;
    conversationType: ConversationType | string;
    cleanAt: Date | null;
    deletedAt: Date | null;
    readAt: Date | null;
    unreadCount: number;
    /** Site Management id for Guard↔SM/SS and SS↔SS shared-site scoped threads. */
    contextSiteId: mongoose.Types.ObjectId | null;
    isStopped: boolean;
    stoppedAt: Date | null;
    stopReason: string | null;
    createdAt?: Date;
    updatedAt?: Date;
}

const InboxSchema = new Schema<InboxDoc>(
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
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            default: null,
        },
        commonId: { type: String, required: true, trim: true },
        conversationType: {
            type: String,
            enum: Object.values(ConversationType),
            default: ConversationType.DIRECT,
        },
        cleanAt: { type: Date, default: null },
        deletedAt: { type: Date, default: null },
        readAt: { type: Date, default: null },
        unreadCount: { type: Number, default: 0, min: 0 },
        contextSiteId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        isStopped: { type: Boolean, default: false },
        stoppedAt: { type: Date, default: null },
        stopReason: {
            type: String,
            default: null,
        },
    },
    { timestamps: true }
);

InboxSchema.index({ from: 1, updatedAt: -1 });
InboxSchema.index({ commonId: 1, from: 1 }, { unique: true });
InboxSchema.index({ contextSiteId: 1, isStopped: 1 });
InboxSchema.index({ to: 1, conversationType: 1, deletedAt: 1 });

export const Inbox = model<InboxDoc>(AppStatic.modelConstants.InboxModel, InboxSchema);
