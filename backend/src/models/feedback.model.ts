import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { FeedbackRating, FeedbackTopic } from "../utils/enum";

export interface feedbackModelDoc {
    rating: number;           // FeedbackRating 1–5
    topic: number;            // FeedbackTopic 1–4
    description: string;      // max 300 chars
    createdBy: mongoose.Types.ObjectId;
    createdByType: number;    // UserType
    isDeleted: number;
}

const feedbackModelSchema = new Schema<feedbackModelDoc>(
    {
        rating: {
            type: Number,
            enum: Object.values(FeedbackRating).filter((v) => typeof v === "number"),
            required: true,
        },
        topic: {
            type: Number,
            enum: Object.values(FeedbackTopic).filter((v) => typeof v === "number"),
            required: true,
        },
        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: "",
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        createdByType: {
            type: Number,
            required: true,
        },
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes",
        },
    },
    { timestamps: true }
);

export const Feedback = model<feedbackModelDoc>(
    AppStatic.modelConstants.Feedback,
    feedbackModelSchema
);
