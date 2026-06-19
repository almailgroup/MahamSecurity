import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import { ManualEntryActionType } from "../../enum";
import { PENALTY_AMOUNT_MAX } from "../../constants/penaltyAmountConstants";

const rejectManualEntryRequestValidator = (req: Request) =>
  z.object({
    requestId: objectIdValidator(req, "requestId"),
    rejectionReason: z
      .string({
        required_error: req.t("validation.rejectionReason_required"),
        invalid_type_error: req.t("validation.rejectionReason_invalid"),
      })
      .min(2, req.t("validation.rejectionReason_too_short"))
      .max(500),
  });

const manualEntryAppliedActionSchema = (req: Request) =>
  z
    .number({
      invalid_type_error: req.t("validation.actionType_invalid"),
    })
    .int()
    .refine(
      (value) =>
        [
          ManualEntryActionType.PENALTY_DEDUCTION,
          ManualEntryActionType.HALF_DAY,
          ManualEntryActionType.ABSENT,
        ].includes(value),
      { message: req.t("validation.actionType_invalid") }
    )
    .optional();

const optionalTimeSchema = (req: Request) =>
  z
    .string({
      invalid_type_error: req.t("validation.time_invalid"),
    })
    .trim()
    .optional()
    .nullable();

const optionalPenaltySchema = (req: Request) =>
  z
    .number({
      invalid_type_error: req.t("validation.penaltyAmount_invalid"),
    })
    .positive(req.t("validation.penaltyAmount_must_be_positive"))
    .max(PENALTY_AMOUNT_MAX, req.t("validation.penaltyAmount_max"))
    .optional()
    .nullable();

const approveManualEntryRequestValidator = (req: Request) =>
  z.object({
    requestId: objectIdValidator(req, "requestId"),
    appliedActionType: manualEntryAppliedActionSchema(req),
    appliedCheckInTime: optionalTimeSchema(req),
    appliedCheckOutTime: optionalTimeSchema(req),
    appliedPenaltyAmount: optionalPenaltySchema(req),
  });

const cancelManualEntryRequestValidator = (req: Request) =>
  z.object({
    requestId: objectIdValidator(req, "requestId"),
  });

export default {
  approveManualEntryRequestValidator,
  rejectManualEntryRequestValidator,
  cancelManualEntryRequestValidator,
};
