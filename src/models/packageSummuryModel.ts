import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface PackageSummary {
    company: mongoose.Types.ObjectId;
    package: mongoose.Types.ObjectId;
    amount: number;
}

const PackageSummarySchema = new Schema<PackageSummary>(
    {
        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
        },
        package: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.PackageModel,
        },
        amount: { type: Number },
    },
    { timestamps: true }
);

export const PackageSummary = model<PackageSummary>(
    AppStatic.modelConstants.PackageSummaryModel,
    PackageSummarySchema
);
