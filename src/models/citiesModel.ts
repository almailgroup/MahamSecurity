import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface cityModelDoc {
  _id?: mongoose.ObjectId;
  name: string;
  stateId: String;
  stateCode: string;
  countryId: String;
  countryCode: string;
  latitude: number;
  longitude: number;
  isActive: number;
  flag: number;
}

const cityModelSchema = new Schema<cityModelDoc>(
  {
    name: { type: String, required: false },
    stateId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.StateModel,
      required: false,
    },
    stateCode: { type: String, required: false },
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
    countryCode: { type: String, required: false },
    latitude: { type: Number, required: false },
    longitude: { type: Number, required: false },
    flag: { type: Number, required: false },
  },
  { timestamps: true }
);

export const City = model<cityModelDoc>(
  AppStatic.modelConstants.CityModel,
  cityModelSchema
);
