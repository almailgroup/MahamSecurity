import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import moment from "moment-timezone";
import { PenaltyStatus } from "../../enum";
import { PenaltyOption } from "../../../models/penaltyOptionModel";

const isOtherPenaltyOptionTitle = (title: any): boolean => {
  const en = typeof title === "object" && title ? String(title.en || "") : String(title || "");
  return /^others?$/i.test(en.trim());
};

const isBlank = (value: unknown) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

export const createPenaltyValidator = (req: Request) =>
  z
    .object({
      guardId: z.string().min(1, req.t("penalty.guard_id_required")),
      comments: z.string().trim().optional().nullable(),
      penaltyOptionId: z
        .string({ required_error: req.t("penalty.penalty_option_required") })
        .min(1, req.t("penalty.penalty_option_required")),
      penaltyAmount: z
        .number()
        .gt(0, req.t("penalty.amount_must_be_positive"))
        .optional()
        .nullable(),
      inspectionId: z.string().optional().nullable(),
      scheduledTaskId: z.string().optional().nullable(),
      date: z.string().optional().nullable(),
      attachments: z
        .array(
          z.object({
            name: z.string().min(1),
            path: z.string().min(1),
            size: z.number().optional().nullable(),
            type: z
              .string()
              .optional()
              .nullable()
              .refine(
                (value) =>
                  value == null ||
                  value === "" ||
                  ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(value),
                { message: req.t("penalty.attachments_invalid_type") }
              ),
            thumbnail: z.string().nullable().optional(),
          })
        )
        .max(5)
        .optional()
        .nullable(),
      latitude: z.union([z.number(), z.string()]).optional().nullable(),
      longitude: z.union([z.number(), z.string()]).optional().nullable(),
    })
    .superRefine(async (data, ctx) => {
      const hasLatitude = !isBlank(data.latitude);
      const hasLongitude = !isBlank(data.longitude);
      if (hasLatitude !== hasLongitude) {
        ctx.addIssue({
          path: [hasLatitude ? "longitude" : "latitude"],
          code: z.ZodIssueCode.custom,
          message: req.t("site.Location_required"),
        });
      }
      if (hasLatitude) {
        const lat = Number(data.latitude);
        if (!Number.isFinite(lat)) {
          ctx.addIssue({
            path: ["latitude"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.latitude_invalid"),
          });
        } else if (lat < -90 || lat > 90) {
          ctx.addIssue({
            path: ["latitude"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.latitude_range"),
          });
        }
      }
      if (hasLongitude) {
        const lng = Number(data.longitude);
        if (!Number.isFinite(lng)) {
          ctx.addIssue({
            path: ["longitude"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.longitude_invalid"),
          });
        } else if (lng < -180 || lng > 180) {
          ctx.addIssue({
            path: ["longitude"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.longitude_range"),
          });
        }
      }

      if (!mongoose.Types.ObjectId.isValid(data.guardId)) {
        ctx.addIssue({
          path: ["guardId"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.guard_id_invalid"),
        });
      }
      if (!mongoose.Types.ObjectId.isValid(data.penaltyOptionId)) {
        ctx.addIssue({
          path: ["penaltyOptionId"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.penalty_option_invalid"),
        });
        return;
      }

      const option = await PenaltyOption.findOne({
        _id: data.penaltyOptionId,
        isActive: 1,
      }).lean();

      if (!option) {
        ctx.addIssue({
          path: ["penaltyOptionId"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.penalty_option_not_found"),
        });
        return;
      }

      if (data.penaltyAmount == null || Number.isNaN(Number(data.penaltyAmount)) || Number(data.penaltyAmount) <= 0) {
        ctx.addIssue({
          path: ["penaltyAmount"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.amount_must_be_positive"),
        });
      }

      if (isOtherPenaltyOptionTitle(option.title)) {
        const comments = String(data.comments || "").trim();
        if (comments.length < 5) {
          ctx.addIssue({
            path: ["comments"],
            code: z.ZodIssueCode.custom,
            message: req.t("penalty.comments_min_length"),
          });
        }
      }

      if (data.inspectionId && !mongoose.Types.ObjectId.isValid(data.inspectionId)) {
        ctx.addIssue({
          path: ["inspectionId"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.inspection_id_invalid"),
        });
      }
      if (data.scheduledTaskId && !mongoose.Types.ObjectId.isValid(data.scheduledTaskId)) {
        ctx.addIssue({
          path: ["scheduledTaskId"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.scheduled_task_id_invalid"),
        });
      }
      if (data.date) {
        const dateStr = String(data.date).trim();
        const parsed = moment(dateStr, ["YYYY-MM-DD", moment.ISO_8601], true);
        if (!parsed.isValid()) {
          ctx.addIssue({
            path: ["date"],
            code: z.ZodIssueCode.custom,
            message: req.t("penalty.date_invalid"),
          });
        }
      }
    });

export const reviewPenaltyValidator = (req: Request) =>
  z
    .object({
      status: z.union([z.literal(PenaltyStatus.APPROVED), z.literal(PenaltyStatus.REJECTED)], {
        errorMap: () => ({ message: req.t("penalty.invalid_status") }),
      }),
      companyPenaltyAmount: z
        .number()
        .gt(0, req.t("penalty.amount_must_be_positive"))
        .optional()
        .nullable(),
      rejectReason: z.string().optional().nullable(),
    })
    .superRefine((data, ctx) => {
      if (data.status === PenaltyStatus.REJECTED && (!data.rejectReason || data.rejectReason.trim() === "")) {
        ctx.addIssue({
          path: ["rejectReason"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.reject_reason_required"),
        });
      }
    });

export const revokePenaltyValidator = (req: Request) =>
  z.object({
    revokeReason: z
      .string({ required_error: req.t("penalty.revoke_reason_required") })
      .trim()
      .min(1, req.t("penalty.revoke_reason_required"))
      .regex(/[A-Za-z]/, {
        message: req.t("penalty.revoke_reason_invalid"),
      }),
    attendanceAction: z
      .union([z.literal("approve"), z.literal("keep_previous")])
      .optional()
      .nullable(),
  });

export const revokeIncompleteTaskPenaltyValidator = (req: Request) =>
  z.object({
    scheduledTaskId: z.string().min(1, req.t("task.not_found")),
    revokeReason: z
      .string({ required_error: req.t("penalty.revoke_reason_required") })
      .trim()
      .min(1, req.t("penalty.revoke_reason_required"))
      .regex(/[A-Za-z]/, {
        message: req.t("penalty.revoke_reason_invalid"),
      }),
  });

export default {
  createPenaltyValidator,
  reviewPenaltyValidator,
  revokePenaltyValidator,
  revokeIncompleteTaskPenaltyValidator,
};
