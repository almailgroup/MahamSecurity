import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";

// const bankDetailsSchema = (req: Request) =>
//   z.object({
//     accountNumber: z
//       .string({ required_error: req.t("validation.account_number_required") })
//       .min(1, req.t("validation.account_number_required"))
//       .min(16, req.t("validation.account_number_min"))
//       .max(30, req.t("validation.account_number_max")),
//     accountHolderName: z
//       .string({ required_error: req.t("validation.account_holder_name_required") })
//       .min(1, req.t("validation.account_holder_name_required"))
//       .min(2, req.t("validation.account_holder_name_min"))
//       .max(55, req.t("validation.account_holder_name_max")),
//     bankName: z
//       .string({ required_error: req.t("validation.bank_name_required") })
//       .min(1, req.t("validation.bank_name_required"))
//       .min(2, req.t("validation.bank_name_min"))
//       .max(55, req.t("validation.bank_name_max")),
//     swiftCode: z
//       .string({ required_error: req.t("validation.swift_code_required") })
//       .min(1, req.t("validation.swift_code_required"))
//       .min(8, req.t("validation.swift_code_min"))
//       .max(16, req.t("validation.swift_code_max")),
//   });

const basePayrollSettingSchema = (req: Request) =>
  z.object({
    guardId: objectIdValidator(req, "guardId"),
    basicWage: z
      .number({
        required_error: req.t("validation.basic_wage_required"),
        invalid_type_error: req.t("validation.basic_wage_must_be_number"),
      })
      .min(0, req.t("validation.basic_wage_must_be_positive")),
    grossWage: z
      .number({
        required_error: req.t("validation.gross_wage_required"),
        invalid_type_error: req.t("validation.gross_wage_must_be_number"),
      })
      .min(0, req.t("validation.gross_wage_must_be_positive")),
    netWage: z
      .number({
        required_error: req.t("validation.net_wage_required"),
        invalid_type_error: req.t("validation.net_wage_must_be_number"),
      })
      .min(0, req.t("validation.net_wage_must_be_positive")),
    pfContribution: z
      .number({
        // required_error: req.t("validation.pf_contribution_required"),
        invalid_type_error: req.t("validation.pf_contribution_must_be_number"),
      })
      .min(0, req.t("validation.pf_contribution_must_be_positive"))
      .optional(),
    pfContributionType: z
      .number({
        // required_error: req.t("validation.pf_contribution_type_required"),
      })
      .int()
      .min(1)
      .max(2)
      .optional(),
    // accountNumber: z
    //   .string({ required_error: req.t("validation.account_number_required") })
    //   .min(1, req.t("validation.account_number_required"))
    //   .min(16, req.t("validation.account_number_min"))
    //   .max(30, req.t("validation.account_number_max")),
    // accountHolderName: z
    //   .string({
    //     required_error: req.t("validation.account_holder_name_required"),
    //   })
    //   .min(1, req.t("validation.account_holder_name_required"))
    //   .min(2, req.t("validation.account_holder_name_min"))
    //   .max(55, req.t("validation.account_holder_name_max")),
    accountNumber: z
      .string({ required_error: req.t("validation.account_number_required") })
      .trim()
      .min(9, req.t("validation.account_number_min"))
      .max(18, req.t("validation.account_number_max"))
      .regex(/^[A-Za-z0-9]+$/, {
        message: req.t("validation.account_number_numeric"),
      })
      .refine(val => val !== '', {
        message: req.t("validation.account_number_required"),
      }),

    accountHolderName: z
      .string({
        required_error: req.t("validation.account_holder_name_required"),
      })
      .trim()
      .min(2, req.t("validation.account_holder_name_min"))
      .max(55, req.t("validation.account_holder_name_max"))
      // Uncomment below if you want to enforce alphabets only
      .regex(/^[A-Za-z\s]+$/, {
        message: req.t("validation.account_holder_name_alpha_only"),
      })
      .refine(val => val !== '', {
        message: req.t("validation.account_holder_name_required"),
      }),
    bankName: z
      .string({ required_error: req.t("validation.bank_name_required") })
      .min(1, req.t("validation.bank_name_required"))
      .min(2, req.t("validation.bank_name_min"))
      .max(55, req.t("validation.bank_name_max")),
    swiftCode: z
      .string({ required_error: req.t("validation.swift_code_required") })
      .min(1, req.t("validation.swift_code_required"))
      .min(8, req.t("validation.swift_code_min"))
      .max(16, req.t("validation.swift_code_max")),
    notes: z.string().optional(),
    effectedDate: z
      .string({ required_error: req.t("payroll.effected_date_required") })
      .regex(/^\d{4}-\d{2}$/, { message: req.t("validation.invalid_date_format") })
      .refine(
        (val) => {
          const [year, month] = val.split("-").map(Number);
          const now = new Date();
          const currentYear = now.getFullYear();
          const currentMonth = now.getMonth() + 1;
          if (year < currentYear) return false;
          if (year === currentYear && month < currentMonth) return false;
          return true;
        },
        { message: req.t("payroll.effected_date_cannot_be_past") }
      ),
  });

const payrollSettingValidator = (req: Request) => basePayrollSettingSchema(req);
// .superRefine(async (data, ctx) => {
// Add any custom validations here if needed
// if (data.grossWage < data.basicWage) {
//   ctx.addIssue({
//     code: z.ZodIssueCode.custom,
//     message: req.t("validation.gross_wage_must_be_greater_than_basic"),
//     path: ["grossWage"],
//   });
// }
// });

const updatePayrollSettingValidator = (req: Request) =>
  basePayrollSettingSchema(req)
    .partial()
    .extend({
      payrollSettingId: objectIdValidator(req, "payrollSettingId"),
    });
// .superRefine(async (data, ctx) => {
//   if (
//     data.grossWage !== undefined &&
//     data.basicWage !== undefined &&
//     data.grossWage < data.basicWage
//   ) {
//     ctx.addIssue({
//       code: z.ZodIssueCode.custom,
//       message: req.t("validation.gross_wage_must_be_greater_than_basic"),
//       path: ["grossWage"],
//     });
//   }
// });

const updateMultipleBankDetailsValidator = (req: Request) =>
  z.object({
    guards: z.array(
      z.object({
        guardId: objectIdValidator(req, "guardId"),
        accountNumber: z
          .string({ required_error: req.t("validation.account_number_required") })
          .min(1, req.t("validation.account_number_required"))
          .min(16, req.t("validation.account_number_min"))
          .max(30, req.t("validation.account_number_max"))
          .optional(),
        accountHolderName: z
          .string({ required_error: req.t("validation.account_holder_name_required") })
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
      }), { required_error: req.t("validation.guards_must_be_array") }
    ),
  });

export default { payrollSettingValidator, updatePayrollSettingValidator, updateMultipleBankDetailsValidator };
