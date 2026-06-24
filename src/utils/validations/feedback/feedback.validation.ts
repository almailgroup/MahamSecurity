import { z } from "zod";
import { Request } from "express";
import { isEmpty } from "lodash";
import mongoose from "mongoose";

export const feedbackCreteAndUpdateValidator = (req: Request) =>
  z.object({
    feedbackId: z.string().optional(),
    title: z
      .string()
      .min(1, req.t("feedback.title_required"))
      .max(255, req.t("feedback.title_max")),
  }).superRefine((data, ctx) => {
    if (!isEmpty(data.feedbackId) && !mongoose.Types.ObjectId.isValid(data.feedbackId)) {
      ctx.addIssue({
        path: ["feedbackId"],
        code: z.ZodIssueCode.custom,
        message: req.t("feedback.feedbackId_invalid")
      });
    }
  });

export default {
  feedbackCreteAndUpdateValidator,
};
