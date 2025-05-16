import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';

export interface IDocument extends MongooseDocument {
    name: string;
    description?: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    thumbnail: string;
    user: mongoose.Types.ObjectId;
    isDeleted: number;
}

const documentSchema = new Schema<IDocument>(
    {
        name: {
            type: String,
            required: false,
            trim: true
        },
        description: {
            type: String,
            trim: true
        },
        fileUrl: {
            type: String,
            required: true
        },
        fileType: {
            type: String,
            required: false
        },
        fileSize: {
            type: Number,
            required: false
        },
        thumbnail: {
            type: String,
            required: false
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true
        },
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes"
        }
    },
    {
        timestamps: true
    }
);

export const Document = mongoose.model<IDocument>(AppStatic.modelConstants.DocumentModel, documentSchema); 