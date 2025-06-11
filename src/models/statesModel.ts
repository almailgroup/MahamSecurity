import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface stateModelDoc {
  _id?: mongoose.ObjectId;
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
      default: 0,
      comment: "0 -> Active | 1 -> In-Active",
    },
  },
  { timestamps: true }
);

export const State = model<stateModelDoc>(
  AppStatic.modelConstants.StateModel,
  stateModelSchema
);
