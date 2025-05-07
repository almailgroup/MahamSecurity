import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface stateModelDoc {
  name: string;
  countryId: String;
  isActive: number;
}

const stateModelSchema = new Schema<stateModelDoc>(
  {
    name: { type: String, required: false },
    countryId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.CountriesModel,
      required: false,
    },
    isActive: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
  },
  { timestamps: true }
);

export const State = model<stateModelDoc>(
  AppStatic.modelConstants.StateModel,
  stateModelSchema
);
