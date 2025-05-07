import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface countryModelDoc {
  code: string;
  name: string;
  phoneCode: number;
  deliveryDays: number;
  isActive: number;
}

const countryModelSchema = new Schema<countryModelDoc>(
  {
    code: { type: String, required: false },
    name: { type: String, required: false },
    phoneCode: { type: Number, required: false },
    deliveryDays: { type: Number, required: false },
    isActive: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
  },
  { timestamps: true }
);

export const Country = model<countryModelDoc>(
  AppStatic.modelConstants.CountriesModel,
  countryModelSchema
);
