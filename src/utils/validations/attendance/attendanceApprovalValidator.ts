import { z } from "zod";
import { Request } from "express";
import { objectIdValidator } from "../common/commonValidator";
import { AttendanceRejectionActionType } from "../../enum";
import { PENALTY_AMOUNT_MAX } from "../../constants/penaltyAmountConstants";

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
    })
    .superRefine((data, ctx) => {
      if (data.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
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
          return;
        }
        if (data.penaltyAmount > PENALTY_AMOUNT_MAX) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.penaltyAmount_max"),
            path: ["penaltyAmount"],
          });
        }
      }
    });

export default {
  approveAttendanceApprovalValidator,
  rejectAttendanceApprovalValidator,
};
