import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import {
  objectIdValidator,
  uploadRelativePathValidator,
} from "../common/commonValidator";
import {
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  SelfieReminderTargetType,
} from "../../enum";

export const sendSelfieReminderValidator = (req: Request) =>
  z
    .object({
      // Legacy
      guardId: objectIdValidator(req, "guardId", true),
      targetType: z
        .number({
          invalid_type_error: req.t("selfie_reminder.invalid_target_type"),
        })
        .int()
        .optional(),
      targetId: objectIdValidator(req, "targetId", true),
      siteIds: z
        .array(
          z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: req.t("validation.invalid_id"),
          })
        )
        .optional(),
      guardIds: z
        .array(
          z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: req.t("validation.invalid_id"),
          })
        )
        .optional(),
      groupIds: z
        .array(
          z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: req.t("validation.invalid_id"),
          })
        )
        .optional(),
    })
    .superRefine((data, ctx) => {
      const hasLegacy = Boolean(data.guardId);
      const hasTarget = data.targetType !== undefined && data.targetType !== null;
      if (!hasLegacy && !hasTarget) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.invalid_target_type"),
          path: ["targetType"],
        });
        return;
      }
      if (!hasTarget) return;

      const tt = Number(data.targetType);
      if (
        ![
          SelfieReminderTargetType.GUARD,
          SelfieReminderTargetType.GUARD_GROUP,
          SelfieReminderTargetType.SITE,
          SelfieReminderTargetType.SITES,
        ].includes(tt)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.invalid_target_type"),
          path: ["targetType"],
        });
        return;
      }
      if (tt === SelfieReminderTargetType.SITE && !data.targetId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.invalid_id"),
          path: ["targetId"],
        });
      }
      if (
        tt === SelfieReminderTargetType.GUARD &&
        !data.targetId &&
        (!data.guardIds || data.guardIds.length < 1)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.guards_required"),
          path: ["guardIds"],
        });
      }
      if (
        tt === SelfieReminderTargetType.GUARD_GROUP &&
        !data.targetId &&
        (!data.groupIds || data.groupIds.length < 1)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.group_ids_required"),
          path: ["groupIds"],
        });
      }
      if (tt === SelfieReminderTargetType.SITES && (!data.siteIds || data.siteIds.length < 1)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.site_ids_required"),
          path: ["siteIds"],
        });
      }
    });

export const uploadSelfieReminderValidator = (req: Request) =>
  z
    .object({
      selfieReminderId: objectIdValidator(req, "selfieReminderId"),
      // After reminder is sent: selfie OR reason (at least one). Controller enforces business rules.
      // Must be relative fileKey from /upload/get-upload-signed-url (e.g. images/….jpg), not a full URL
      selfieImage: uploadRelativePathValidator(req, "validation.image_required")
        .refine(
          (val) => !/^(https?:|data:|blob:|s3:)/i.test(val) && !val.includes("://"),
          { message: req.t("validation.image_required") }
        )
        .optional()
        .nullable(),
      // GeoJSON order: [longitude, latitude] — required when selfieImage is sent
      coordinates: z
        .array(z.number(), {
          invalid_type_error: req.t("validation.coordinates_array_invalid"),
        })
        .length(2, req.t("validation.coordinates_length"))
        .optional()
        .nullable(),
      reason: z
        .string()
        .trim()
        .max(2000, req.t("selfie_reminder.reason_max_length"))
        .optional()
        .nullable(),
    })
    .superRefine((data, ctx) => {
      const hasSelfie = Boolean(String(data.selfieImage || "").trim());
      const hasReason = String(data.reason || "").trim().length >= 5;
      if (!hasSelfie && !hasReason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reason"],
          message: req.t("selfie_reminder.selfie_or_reason_required"),
        });
      }
      if (hasSelfie && (!data.coordinates || data.coordinates.length !== 2)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["coordinates"],
          message: req.t("validation.coordinates_required"),
        });
      }
    });

export const reviewSelfieReminderValidator = (req: Request) =>
  z
    .object({
      decision: z.number({
        required_error: req.t("selfie_reminder.invalid_review_decision"),
      }),
      reviewAction: z.number().optional().nullable(),
      reviewNotes: z.string().trim().max(2000).optional().nullable(),
      penaltyOptionId: objectIdValidator(req, "penaltyOptionId", true).nullable().optional(),
      penaltyAmount: z.number().positive().optional().nullable(),
    })
    .superRefine((data, ctx) => {
      if (
        ![
          SelfieReminderReviewDecision.ACCEPTED,
          SelfieReminderReviewDecision.REJECTED,
        ].includes(Number(data.decision))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("selfie_reminder.invalid_review_decision"),
          path: ["decision"],
        });
      }
      if (Number(data.decision) === SelfieReminderReviewDecision.ACCEPTED) {
        const notes = String(data.reviewNotes || "").trim();
        if (notes.length < 5) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("selfie_reminder.approve_reason_required"),
            path: ["reviewNotes"],
          });
        }
      }
      if (Number(data.decision) === SelfieReminderReviewDecision.REJECTED) {
        if (
          ![
            SelfieReminderReviewAction.ABSENT,
            SelfieReminderReviewAction.HALF_DAY,
            SelfieReminderReviewAction.PENALTY,
          ].includes(Number(data.reviewAction))
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("selfie_reminder.review_action_required"),
            path: ["reviewAction"],
          });
        }
        if (Number(data.reviewAction) === SelfieReminderReviewAction.PENALTY) {
          if (!data.penaltyOptionId) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: req.t("penalty.penalty_option_required"),
              path: ["penaltyOptionId"],
            });
          }
          if (data.penaltyAmount == null || Number(data.penaltyAmount) <= 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: req.t("penalty.amount_must_be_positive"),
              path: ["penaltyAmount"],
            });
          }
        }
      }
    });

export const revokeSelfieReminderValidator = (req: Request) =>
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

export default {
  sendSelfieReminderValidator,
  uploadSelfieReminderValidator,
  reviewSelfieReminderValidator,
  revokeSelfieReminderValidator,
};
