import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface cityModelDoc {
  name: string;
  state_id: String;
  state_code: string;
  country_id: String;
  country_code: string;
  latitude: number;
  longitude: number;
  flag: number;
}

const cityModelSchema = new Schema<cityModelDoc>(
  {
    name: { type: String, required: false },
    state_id: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.StateModel,
      required: false,
    },
    state_code: { type: String, required: false },
    country_id: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.CountriesModel,
      required: false,
    },
    country_code: { type: String, required: false },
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
