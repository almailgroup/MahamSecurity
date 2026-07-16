import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import { PenaltyStatus } from "../../enum";
import { PENALTY_AMOUNT_MAX } from "../../constants/penaltyAmountConstants";

export const createPenaltyValidator = (req: Request) =>
  z.object({
    guardId: z.string().min(1, req.t("penalty.guard_id_required")),
    comments: z.string().trim().min(5, req.t("penalty.comments_min_length")),
    penaltyAmount: z
      .number()
      .min(1, req.t("penalty.amount_must_be_positive"))
      .max(PENALTY_AMOUNT_MAX, req.t("penalty.amount_max")),
    inspectionId: z.string().optional().nullable(),
    date: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (!mongoose.Types.ObjectId.isValid(data.guardId)) {
      ctx.addIssue({
        path: ["guardId"],
        code: z.ZodIssueCode.custom,
        message: req.t("penalty.guard_id_invalid"),
      });
    }
    if (data.inspectionId && !mongoose.Types.ObjectId.isValid(data.inspectionId)) {
      ctx.addIssue({
        path: ["inspectionId"],
        code: z.ZodIssueCode.custom,
        message: req.t("penalty.inspection_id_invalid"),
      });
    }
    if (data.date) {
      if (isNaN(Date.parse(data.date))) {
        ctx.addIssue({
          path: ["date"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.date_invalid"),
        });
      } else {
        const parsedDate = new Date(data.date);
        const limitDate = new Date();
        limitDate.setHours(limitDate.getHours() + 24);
        if (parsedDate > limitDate) {
          ctx.addIssue({
            path: ["date"],
            code: z.ZodIssueCode.custom,
            message: req.t("penalty.future_date_not_allowed"),
          });
        }
      }
    }
  });

export const reviewPenaltyValidator = (req: Request) =>
  z.object({
    status: z.union([
      z.literal(PenaltyStatus.APPROVED),
      z.literal(PenaltyStatus.REJECTED),
    ], {
      errorMap: () => ({ message: req.t("penalty.invalid_status") }),
    }),
    companyPenaltyAmount: z
      .number()
      .min(0, req.t("penalty.amount_must_be_positive"))
      .max(PENALTY_AMOUNT_MAX, req.t("penalty.amount_max"))
      .optional()
      .nullable(),
    rejectReason: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (data.status === PenaltyStatus.REJECTED && (!data.rejectReason || data.rejectReason.trim() === "")) {
      ctx.addIssue({
        path: ["rejectReason"],
        code: z.ZodIssueCode.custom,
        message: req.t("penalty.reject_reason_required"),
      });
    }
  });

export default {
  createPenaltyValidator,
  reviewPenaltyValidator,
};
