import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import { objectIdValidator } from "../common/commonValidator";
import { AttendanceRejectionActionType } from "../../enum";
import { PenaltyOption } from "../../../models/penaltyOptionModel";

const approveAttendanceApprovalValidator = (req: Request) =>
  z.object({
    approvalRequestId: objectIdValidator(req, "approvalRequestId"),
  });

const rejectAttendanceApprovalValidator = (req: Request) =>
  z
    .object({
      approvalRequestId: objectIdValidator(req, "approvalRequestId"),
      rejectionReason: z
        .string({
          required_error: req.t("validation.rejectionReason_required"),
          invalid_type_error: req.t("validation.rejectionReason_invalid"),
        })
        .min(2, req.t("validation.rejectionReason_too_short"))
        .max(500),
      rejectionActionType: z.coerce
        .number({
          required_error: req.t("validation.rejectionActionType_required"),
          invalid_type_error: req.t("validation.rejectionActionType_invalid"),
        })
        .refine(
          (value) =>
            [
              AttendanceRejectionActionType.FULL_DAY_ABSENT,
              AttendanceRejectionActionType.HALF_DAY_LEAVE,
              AttendanceRejectionActionType.PENALTY_DEDUCTION,
            ].includes(value),
          req.t("validation.rejectionActionType_invalid")
        ),
      penaltyAmount: z.coerce.number().optional(),
      penaltyOptionId: z.string().trim().optional().nullable(),
    })
    .superRefine(async (data, ctx) => {
      if (data.rejectionActionType !== AttendanceRejectionActionType.PENALTY_DEDUCTION) {
        return;
      }

      if (!data.penaltyOptionId || !mongoose.Types.ObjectId.isValid(data.penaltyOptionId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("penalty.penalty_option_required"),
          path: ["penaltyOptionId"],
        });
      } else {
        const option = await PenaltyOption.findOne({
          _id: data.penaltyOptionId,
          isActive: 1,
        })
          .select("_id")
          .lean();
        if (!option) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("penalty.penalty_option_not_found"),
            path: ["penaltyOptionId"],
          });
        }
      }

      if (data.penaltyAmount === undefined || Number.isNaN(data.penaltyAmount)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.penaltyAmount_required"),
          path: ["penaltyAmount"],
        });
        return;
      }
      if (data.penaltyAmount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.penaltyAmount_must_be_positive"),
          path: ["penaltyAmount"],
        });
      }
    });

const revokeAttendanceApprovalPenaltyValidator = (req: Request) =>
  z.object({
    approvalRequestId: objectIdValidator(req, "approvalRequestId"),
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
  approveAttendanceApprovalValidator,
  rejectAttendanceApprovalValidator,
  revokeAttendanceApprovalPenaltyValidator,
};
