import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface noticeBoardModelDoc {
    title: string;
    description: string;
    isActive: number;
    isDeleted: number;
    attachment: string
}

const noticeboardModelSchema = new Schema<noticeBoardModelDoc>({
    title: { type: String, trim: true },
    description: { type: String },
    attachment: { type: String },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true })

export const NoticeBoard = model<noticeBoardModelDoc>(AppStatic.modelConstants.NoticeBoardModel, noticeboardModelSchema)