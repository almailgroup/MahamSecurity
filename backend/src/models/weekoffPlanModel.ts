/**
 * @deprecated WeekoffPlan is retired. Recurring week-offs are stored on Guard.weekOffDays
 * (0 = Sunday … 6 = Saturday). Do not use this collection for new features.
 */
/*
import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface weekoffPlanModelDoc {
  guard: mongoose.Schema.Types.ObjectId;
  year: number;
  weekoffDates: Date[];
}

const weekoffPlanSchema = new Schema<weekoffPlanModelDoc>(
  {
    guard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.GuardModel,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
    weekoffDates: {
      type: [Date],
      default: [],
    },
  },
  { timestamps: true }
);

weekoffPlanSchema.index({ guard: 1, year: 1 }, { unique: true });

export const WeekoffPlan = model<weekoffPlanModelDoc>(
  AppStatic.modelConstants.WeekoffPlanModel,
  weekoffPlanSchema
);
*/

export {};
