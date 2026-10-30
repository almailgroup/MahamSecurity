import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import moment from "moment";

// Helper to check if a given month/year is in the past (not current/future)
const isPastMonth = (month: number, year: number) => {
  const now = moment().utc();
  const currentMonth = now.month() + 1;
  const currentYear = now.year();
  return (
    year < currentYear ||
    (year === currentYear && month < currentMonth)
  );
};

const isCurrentMonth = (month: number, year: number) => {
  const now = moment().utc();
  const currentMonth = now.month() + 1; // moment months are 0-based
  const currentYear = now.year();

  return year === currentYear && month === currentMonth;
};

const pastMonthRefinement = (req: Request) => ({
  message: req.t("validation.cannot_release_for_current_or_future_month"),
  path: ["month"],
});

const currentMonthRefinement = (req: Request) => ({
  message: req.t("validation.only_current_month_salary_can_be_updated"),
  path: ["month"],
});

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
      .regex(/^[0-9]+$/, {
        message: req.t("validation.account_number_numeric"),
      })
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
  }).refine(
    (data) => isPastMonth(data.month, data.year),
    pastMonthRefinement(req)
  );

const ReleaseBulkSalaryValidator = (req: Request) =>
  z.object({
    guardIds: z
      .array(objectIdValidator(req, "guardId"), { required_error: req.t("guard.guardId_must_be_array") }),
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
  }).refine(
    (data) => isPastMonth(data.month, data.year),
    pastMonthRefinement(req)
  );

const updateSalaryValidator = (req: Request) =>
  z.object({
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
  }).refine(
    (data) => isCurrentMonth(data.month, data.year),
    currentMonthRefinement(req)
  );

const updateOvertimeBonusValidator = (req: Request) =>
  z.object({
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
    guards: z
      .array(
        z
          .object({
            id: objectIdValidator(req, "guardId"),
            bonus: z.number().min(0).optional(),
            penaltyDeductions: z.number().min(0).optional(),
            bonusNote: z
              .string()
              .trim()
              .max(200, req.t("salary.bonus_note_max"))
              .optional(),
          })
          .superRefine((guard, ctx) => {
            const bonus = Number(guard.bonus ?? 0);
            const note = (guard.bonusNote ?? "").trim();
            if (bonus > 0 && note.length < 2) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("salary.bonus_note_required"),
                path: ["bonusNote"],
              });
            }
          }),
        { required_error: req.t("guard.guardId_must_be_array") }
      ),
  });

const calculateSalaryValidator = (req: Request) =>
  z.object({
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

const IncompleteTaskPenaltyDecisionsValidator = (req: Request) =>
  z.object({
    month: z
      .number({
        required_error: req.t("validation.month_required"),
        invalid_type_error: req.t("validation.month_must_be_number"),
      })
      .min(1)
      .max(12),
    year: z
      .number({
        required_error: req.t("validation.year_required"),
        invalid_type_error: req.t("validation.year_must_be_number"),
      })
      .min(1),
    decisions: z
      .array(
        z.object({
          scheduledTaskId: objectIdValidator(req, "scheduledTaskId"),
          applyPenalty: z.boolean(),
          penaltyAmount: z.number().gt(0).optional().nullable(),
          comments: z.string().trim().min(5).max(500).optional().nullable(),
        })
      )
      .min(1),
  })
    .superRefine((data, ctx) => {
      data.decisions.forEach((item, index) => {
        if (item.applyPenalty) {
          if (!item.penaltyAmount || Number(item.penaltyAmount) <= 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: req.t("penalty.amount_must_be_positive"),
              path: ["decisions", index, "penaltyAmount"],
            });
          }
          if (!item.comments || String(item.comments).trim().length < 5) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: req.t("penalty.comments_min_length"),
              path: ["decisions", index, "comments"],
            });
          }
        }
      });
    });

export default {
  payrollValidator,
  updateSalaryValidator,
  ReleaseBulkSalaryValidator,
  updateOvertimeBonusValidator,
  calculateSalaryValidator,
  IncompleteTaskPenaltyDecisionsValidator,
};
