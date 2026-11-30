import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface pushTokenModelDoc {
  userId: String;
  isActive: boolean;
  pushToken: String;
  deviceId: String;
}

const pushTokenSchema = new Schema<pushTokenModelDoc>(
  {
    userId: {
      type: mongoose.Types.ObjectId,
    },
    pushToken: {
      type: String,
    },
    deviceId: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const PushToken = model<pushTokenModelDoc>(
  AppStatic.modelConstants.PushTokenModel,
  pushTokenSchema
);
