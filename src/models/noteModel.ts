import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";
export interface NoteDocument {
    name: string;
    description: string;
    type: string;
    fileUrl: string;
    size: string;
}

const noteDocumentSchema = new Schema<NoteDocument>(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true, default: "" },
        type: { type: String, required: true, trim: true },
        fileUrl: { type: String, required: true, trim: true },
        size: { type: String, required: true, trim: true }
    },
    { _id: false }
);

export interface notedModelDoc {
    guardId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    adminId: mongoose.Types.ObjectId;
    document?: NoteDocument[] | null;
    title: string;
    description: string;
    date: Date;
    isDeleted: number;
    createdBy: mongoose.Types.ObjectId;
    createdByType: number;
}

const notedModelSchema = new Schema<notedModelDoc>(
    {
        guardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        adminId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        siteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        document: {
            type: [noteDocumentSchema],
            default: [],
        },
        title: { type: String, trim: true },
        description: { type: String },
        date: { type: Date },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        createdByType: {
            type: Number,
            enum: UserType,
        },
    },
    { timestamps: true }
);

export const Note = model<notedModelDoc>(AppStatic.modelConstants.Note, notedModelSchema);
