import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface countryModelDoc {
  _id?: mongoose.ObjectId;
  code: string;
  name: string;
  nationality?: string;
  phoneCode: number;
  isActive: number;
}

const countryModelSchema = new Schema<countryModelDoc>(
  {
    code: { type: String, required: false },
    name: { type: String, required: false },
    nationality: { type: String, required: false },
    phoneCode: { type: Number, required: false },
    isActive: {
      type: Number,
      default: 0,
      comment: "0 -> Active | 1 -> In-Active",
    },
  },
  { timestamps: true }
);

export const Country = model<countryModelDoc>(
  AppStatic.modelConstants.CountriesModel,
  countryModelSchema
);
