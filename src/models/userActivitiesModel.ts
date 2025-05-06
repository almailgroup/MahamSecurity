import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface userActivitiesModelDoc {
  userId: String;
  title: string;
  description: string;
}

const userActivitiesModelSchema = new Schema<userActivitiesModelDoc>(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    title: { type: String, require: false, default: null },
    description: { type: String, require: false, default: null },
  },
  { timestamps: true }
);

export const UserActivities = model<userActivitiesModelDoc>(
  AppStatic.modelConstants.UserActivities,
  userActivitiesModelSchema
);
