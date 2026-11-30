import { z } from "zod";
import { Request } from "express";

/*
 * Legacy annual leave settings validator (annualPaidLeave, annualCompOffsLeave, annualFloaterLeave).
 * Routes disabled — leave balances are managed via company leave policy per guard.
 */
export const leaveSettingValidator = (_req: Request) =>
  z.object({
    annualPaidLeave: z.number().optional(),
    annualCompOffsLeave: z.number().optional(),
    annualFloaterLeave: z.number().optional(),
  });

/*
export const leaveSettingValidator = (req: Request) =>
  z.object({
    annualPaidLeave: z
      .number({
        required_error: req.t("validation.annualPaidLeave_required"),
        invalid_type_error: req.t("validation.annualPaidLeave_invalid"),
      })
      .min(0, req.t("validation.annualPaidLeave_min"))
      .max(365, req.t("validation.annualPaidLeave_max")),

    annualCompOffsLeave: z
      .number({
        required_error: req.t("validation.annualCompOffsLeave_required"),
        invalid_type_error: req.t("validation.annualCompOffsLeave_invalid"),
      })
      .min(0, req.t("validation.annualCompOffsLeave_min"))
      .max(365, req.t("validation.annualCompOffsLeave_max")),

    annualFloaterLeave: z
      .number({
        required_error: req.t("validation.annualFloaterLeave_required"),
        invalid_type_error: req.t("validation.annualFloaterLeave_invalid"),
      })
      .min(0, req.t("validation.annualFloaterLeave_min"))
      .max(365, req.t("validation.annualFloaterLeave_max")),
  });
*/

export default {
  leaveSettingValidator,
};
