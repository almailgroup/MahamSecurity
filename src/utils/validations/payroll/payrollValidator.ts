import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";

const payrollValidator = (req: Request) =>
  z.object({
    guardId: objectIdValidator(req, "guardId"),
    month: z
      .number({
        required_error: req.t("validation.month_required"),
        invalid_type_error: req.t("validation.month_must_be_number"),
      })
      .min(1, req.t("validation.month_must_be_positive"))
      .max(12, req.t("validation.month_must_be_less_than_12")),
    year: z
      .number({
        required_error: req.t("validation.year_required"),
        invalid_type_error: req.t("validation.year_must_be_number"),
      })
      .min(1, req.t("validation.year_must_be_positive")),
    transactionId: z
      .string()
      .optional(),
    overtimeMinutes: z
      .number({
        required_error: req.t("validation.overtime_minutes_required"),
        invalid_type_error: req.t("validation.overtime_minutes_must_be_number"),
      })
      .min(0, req.t("validation.overtime_minutes_must_be_positive"))
      .optional(),
    notes: z.string().optional(),
    accountNumber: z
      .string({ required_error: req.t("validation.account_number_required") })
      .min(1, req.t("validation.account_number_required"))
      .min(16, req.t("validation.account_number_min"))
      .max(30, req.t("validation.account_number_max"))
      .optional(),
    accountHolderName: z
      .string({
        required_error: req.t("validation.account_holder_name_required"),
      })
      .min(1, req.t("validation.account_holder_name_required"))
      .min(2, req.t("validation.account_holder_name_min"))
      .max(55, req.t("validation.account_holder_name_max"))
      .optional(),
    bankName: z
      .string({ required_error: req.t("validation.bank_name_required") })
      .min(1, req.t("validation.bank_name_required"))
      .min(2, req.t("validation.bank_name_min"))
      .max(55, req.t("validation.bank_name_max"))
      .optional(),
    swiftCode: z
      .string({ required_error: req.t("validation.swift_code_required") })
      .min(1, req.t("validation.swift_code_required"))
      .min(8, req.t("validation.swift_code_min"))
      .max(16, req.t("validation.swift_code_max"))
      .optional(),
  });

const ReleaseBulkSalaryValidator = (req: Request) =>
  z.object({
    guardIds: z.array(objectIdValidator(req, "guardId")),
    month: z
      .number({
        required_error: req.t("validation.month_required"),
        invalid_type_error: req.t("validation.month_must_be_number"),
      })
      .min(1, req.t("validation.month_must_be_positive"))
      .max(12, req.t("validation.month_must_be_less_than_12")),
    year: z
      .number({
        required_error: req.t("validation.year_required"),
        invalid_type_error: req.t("validation.year_must_be_number"),
      })
      .min(1, req.t("validation.year_must_be_positive")),
  });
export default { payrollValidator, ReleaseBulkSalaryValidator };
