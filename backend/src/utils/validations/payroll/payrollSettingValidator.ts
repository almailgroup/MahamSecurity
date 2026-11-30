import { Request } from "express";
import { z } from "zod";
import { objectIdValidator, PERSON_NAME_PATTERN } from "../common/commonValidator";
import { Salary } from "../../../models/salaryModel";
import { PayrollSetting } from "../../../models/payrollSettingModel";
import { SalaryStatus } from "../../../utils/enum";
import { getCompanyId } from "../../helper/userHelper";
import { findPayrollSubjectProfile } from "../../helper/payrollEmployeeHelper";

export async function getPayrollMinDateLimit(guardId: string, companyId: string): Promise<string> {
  const profile = await findPayrollSubjectProfile(guardId);
  if (!profile) {
    throw new Error("guard.Guard_not_found");
  }
  const joinDate = profile.joinDate;
  if (!joinDate) {
    throw new Error("payroll.guard_details_or_joindate_not_found");
  }

  // Find all released salaries for the guard (not deleted)
  const releasedSalaries = await Salary.find({
    assigneeId: guardId,
    status: SalaryStatus.RELEASED,
    isDeleted: { $ne: 1 },
  });

  if (releasedSalaries.length === 0) {
    // If no payroll has been released yet, min date is the guard's joining date month
    const jDate = new Date(joinDate);
    const year = jDate.getUTCFullYear();
    const month = jDate.getUTCMonth() + 1;
    return `${year}-${String(month).padStart(2, "0")}`;
  }

  // If payroll has already been released at least once, we can select after the latest released month
  let latestReleasedDate = new Date(0);
  for (const s of releasedSalaries) {
    const d = new Date(Date.UTC(s.year, s.month - 1, 1));
    if (d > latestReleasedDate) {
      latestReleasedDate = d;
    }
  }
  // Add 1 month to the latest released month
  latestReleasedDate.setUTCMonth(latestReleasedDate.getUTCMonth() + 1);
  const year = latestReleasedDate.getUTCFullYear();
  const month = latestReleasedDate.getUTCMonth() + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

const validateEffectedDateLimit = (req: Request) => {
  return async (data: any, ctx: z.RefinementCtx) => {
    if (!data.effectedDate) return;

    let guardId = data.guardId;
    if (!guardId && data.payrollSettingId) {
      const setting = await PayrollSetting.findById(data.payrollSettingId).select("assigneeId").lean();
      if (setting) {
        guardId = setting.assigneeId.toString();
      }
    }

    if (!guardId) return;

    try {
      const companyId = await getCompanyId(req);
      const minDate = await getPayrollMinDateLimit(guardId, companyId.toString());

      const [selYear, selMonth] = data.effectedDate.split("-").map(Number);
      const [minYear, minMonth] = minDate.split("-").map(Number);

      if (selYear < minYear || (selYear === minYear && selMonth < minMonth)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("payroll.effected_date_cannot_be_before_limit", { limit: minDate }),
          path: ["effectedDate"],
        });
      }
    } catch (err: any) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t(err.message) || err.message || "Error validating effective date",
        path: ["effectedDate"],
      });
    }
  };
};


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

const basePayrollSettingObject = (req: Request) =>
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
      .regex(/^[0-9]+$/, {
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
      .regex(PERSON_NAME_PATTERN, {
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
      .regex(/^\d{4}-\d{2}$/, { message: req.t("validation.invalid_date_format") }),
  });

const basePayrollSettingSchema = (req: Request) =>
  basePayrollSettingObject(req).superRefine(validateEffectedDateLimit(req));

const payrollSettingValidator = (req: Request) => basePayrollSettingSchema(req);
// ... [comments omitted/preserved as in original]

const updatePayrollSettingValidator = (req: Request) =>
  basePayrollSettingObject(req)
    .partial()
    .extend({
      payrollSettingId: objectIdValidator(req, "payrollSettingId"),
    })
    .superRefine(validateEffectedDateLimit(req));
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
          .regex(/^[0-9]+$/, {
            message: req.t("validation.account_number_numeric"),
          })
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
