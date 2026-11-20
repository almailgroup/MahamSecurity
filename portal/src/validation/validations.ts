import { z } from "zod";
import { phone } from "phone";
import { MAX_RADIUS_KM, MIN_RADIUS_KM } from "@/lib/siteRadius";
import DOMPurify from "dompurify";
import { formatDateInTimezone, getTimezoneTodayYmd } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";
import {
   getGuardConditionalExpiryErrors,
   getGuardConditionalPairErrors,
} from "@/lib/guardExpiryValidation";
import { getGuardPasswordValidationError } from "@/lib/guardPasswordValidation";
import { UserType, TaskPriority, TaskType } from "@/actions/clientCommon";

const parseLocalYYYYMMDD = (dateString: string | undefined): Date | undefined => {
   if (!dateString) return undefined;
   const [year, month, day] = dateString.split("-").map(Number);
   if (!year || !month || !day) return undefined;
   const date = new Date(year, month - 1, day);
   if (Number.isNaN(date.getTime())) return undefined;
   date.setHours(0, 0, 0, 0);
   return date;
};

const getTodayInTimezone = (timezone?: string): Date => {
   if (timezone) {
      const ymd = getTimezoneTodayYmd(timezone);
      const today = parseLocalYYYYMMDD(ymd);
      if (today) return today;
   }
   const today = new Date();
   today.setHours(0, 0, 0, 0);
   return today;
};

const preprocessEmptyValue = (val: unknown): unknown => {
   if (val === "" || val === undefined || val === null) return undefined;
   if (typeof val === "string" && val.trim() === "") return undefined;
   return val;
};

const isSiteMobileNumberValid = (value: string) =>
   phone(value.trim(), { validateMobilePrefix: false }).isValid === true;

const preprocessEmptyMobile = (val: unknown): unknown => {
   const empty = preprocessEmptyValue(val);
   if (empty === undefined) return undefined;
   const subscriberDigits = String(val).trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "");
   if (subscriberDigits.length === 0) return undefined;
   return val;
};

export const loginEmailValidationSchema = (t: any) =>
   z.object({
      email: z
         .string()
         .trim()
         .email({ message: t("account.email_invalid") })
         .nonempty({ message: t("account.email_required") }),

      password: z
         .string()
         .trim()
         .min(1, { message: t("auth.password_required") }),
      mobile: z.string().optional(),
   });

export const loginMobileValidationSchema = (t: any) =>
   z.object({
      mobile: z
         .string()
         .nonempty({ message: t("account.mobile_required") })
         .min(8, t("account.mobile_min"))
         .max(16, t("account.mobile_max")),
      password: z
         .string()
         .trim()
         .min(1, { message: t("auth.password_required") }),
      email: z.string().optional(),
   });

export const forgotPasswordEmailValidationSchema = (t: any) =>
   z.object({
      email: z
         .string()
         .trim()
         .email({ message: t("account.email_invalid") })
         .nonempty({ message: t("account.email_required") }),
      mobile: z.string().optional(),
   });

export const forgotPasswordMobileValidationSchema = (t: any) =>
   z.object({
      mobile: z
         .string()
         .nonempty({ message: t("account.mobile_required") })
         .min(8, t("account.mobile_min"))
         .max(16, t("account.mobile_max")),
      email: z.string().optional(),
   });

export const twoFaValidationSchema = (t: any) =>
   z.object({
      otp: z
         .string()
         .trim()
         .nonempty({ message: t("account.otp_required") }),
   });

export const otpVerifySchema = (t: any) =>
   z.object({
      otp: z
         .string()
         .trim()
         .nonempty({ message: t("account.otp_required") }),
   });

export const resetPasswordSchema = (t: any) => {
   return z
      .object({
         password: z
            .string()
            .trim()
            .min(1, { message: t("auth.password_required") })
            .min(8, { message: t("change_password.new_min") })
            .max(20, { message: t("change_password.new_max") })
            .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/, {
               message: t("change_password.password_format"),
            })
            .refine((val) => val !== "", {
               message: t("auth.password_required"),
            }),

         confirmPassword: z.string().min(1, { message: t("change_password.confirm_required") }),
      })
      .refine((data) => data.password === data.confirmPassword, {
         message: t("change_password.mismatch"),
         path: ["confirmPassword"],
      });
};

export const getAccountSchema = (t: any) =>
   z.object({
      name: z
         .string()
         .regex(/^[A-Za-z\s]+$/, { message: t("account.name_only_letters") })
         .min(2, { message: t("account.name_min") })
         .max(50, { message: t("account.name_max") })
         .refine((val) => val !== "", {
            message: t("account.name_required"),
         }),
      email: z
         .string()
         .nonempty({ message: t("account.email_required") })
         .email({ message: t("account.email_invalid") }),
      mobile: z
         .string()
         .nonempty({ message: t("account.mobile_required") })
         .min(8, { message: t("account.mobile_min") })
         .max(16, { message: t("account.mobile_max") }),
   });

export const getSiteAccountSchema = (t: any) =>
   z.object({
      name: z
         .string()
         .trim()
         .min(2, { message: t("site.name_min") })
         .max(100, { message: t("site.name_max") })
         .regex(/^[a-zA-Z0-9\s]+$/, {
            message: t("site.site_name_no_special_chars"),
         })
         .refine((val) => val !== "", {
            message: t("site.name_required"),
         }),
      email: z
         .string()
         .nonempty({ message: t("account.email_required") })
         .email({ message: t("account.email_invalid") }),
      mobile: z
         .string()
         .nonempty({ message: t("account.mobile_required") })
         .min(8, { message: t("account.mobile_min") })
         .max(16, { message: t("account.mobile_max") }),
   });

export const getNewEmailSchema = (t: any) =>
   z.object({
      email: z
         .string()
         .trim()
         .email({ message: t("account.email_invalid") })
         .min(1, { message: t("account.email_required") }),
   });

export const getNewMobileSchema = (t: any) =>
   z.object({
      mobile: z
         .string()
         .nonempty({ message: t("account.mobile_required") })
         .min(8, { message: t("account.mobile_min") })
         .max(16, { message: t("account.mobile_max") }),
   });

export const getChangePasswordSchema = (t: any) => {
   return z
      .object({
         currentPassword: z.string().nonempty({ message: t("change_password.current_required") }),
         newPassword: z.preprocess(
            (val) => (val === "" ? undefined : val),
            z
               .string({
                  required_error: t("change_password.new_password_required"),
               })
               // z.string()
               .min(1, { message: t("change_password.new_password_required") })
               .min(8, { message: t("change_password.new_min") })
               .max(20, { message: t("change_password.new_max") })
               .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/, {
                  message: t("change_password.new_format"),
               })
         ),
         confirmPassword: z.string().nonempty({ message: t("change_password.confirm_required") }),
      })
      .refine(
         (data) =>
            // Only check mismatch *if* confirmPassword is not empty
            !data.confirmPassword || data.newPassword === data.confirmPassword,
         {
            message: t("change_password.mismatch"),
            path: ["confirmPassword"],
         }
      )
      .refine((data) => data.newPassword !== data.currentPassword, {
         message: t("change_password.same_as_old"),
         path: ["newPassword"],
      });
};
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;

export const rescheduleTaskSchema = (t: any) =>
   z.object({
      rescheduleReason: z
         .string()
         .trim()
         .min(1, { message: t("task.reschedule_reason_required") })
         .min(10, { message: t("task.reschedule_reason_too_short") })
         .max(250, { message: t("task.reschedule_reason_too_long") }),
      rescheduleDate: z
         .string()
         .trim()
         .min(1, { message: t("task.reschedule_date_required") || "Reschedule date is required." })
         .regex(/^\d{4}-\d{2}-\d{2}$/, {
            message: t("task.reschedule_date_invalid") || "Reschedule date is invalid.",
         }),
   });

export const performTaskSchema = (t: any) =>
   z.object({
      note: z
         .string()
         .trim()
         .min(1, { message: t("task.notes_required") })
         .min(2, { message: t("task.notes_min") })
         .max(255, { message: t("task.notes_max") }),
   });

export const performTaskOptionalNoteSchema = (t: any) =>
   z.object({
      note: z
         .string()
         .trim()
         .max(255, { message: t("task.notes_max") })
         .refine((val) => val === "" || val.length >= 2, {
            message: t("task.notes_min"),
         })
         .optional(),
   });

export const companyValidationSchema = (t: any, isEdit = false) =>
   z.object({
      name: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("company_module.name_required"),
            })
            .min(2, { message: t("company_module.name_min") })
            .max(100, { message: t("company_module.name_max") })
            .regex(/^[a-zA-Z\s]+$/, {
               message: t("company_module.name_invalid"),
            })
      ),
      cmpName: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("company_module.cmp_name_required"),
            })
            .trim()
            .min(2, { message: t("company_module.cmp_name_min") })
            .max(100, { message: t("company_module.cmp_name_max") })
            // Must include letters — reject numeric-only names like "111111"
            .regex(/^(?=.*[A-Za-z])[A-Za-z0-9\s.&'\-()]+$/, {
               message: t("company_module.cmp_name_invalid"),
            })
      ),

      email: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("company_module.email_required"),
            })
            .email({ message: t("company_module.email_invalid") })
      ),

      password: z.preprocess(
         (val) => (val === "" ? undefined : val),
         isEdit
            ? z
               .string()
               .max(200, { message: t("company_module.password_max") })
               .optional()
            : z
               .string({
                  required_error: t("company_module.password_required"),
                  invalid_type_error: t("company_module.password_string"),
               })
               .min(8, { message: t("company_module.password_min") })
               .max(20, { message: t("company_module.password_max") })
               .regex(passwordRegex, { message: t("company_module.password_complexity") })
      ),

      mobile: z.preprocess(
         (value) => {
            if (typeof value === "string") {
               const cleaned = value.replace(/[\s+]/g, "");
               return cleaned === "" ? undefined : cleaned;
            }
            return value;
         },
         z
            .string({
               required_error: t("company_module.mobile_required"),
            })
            .min(8, { message: t("company_module.mobile_min") })
            .max(16, { message: t("company_module.mobile_max") })
      ),

      packageId: z
         .string({
            required_error: t("company_module.package_required"),
         })
         .refine((val) => val && val !== "loading" && val !== "error", {
            message: t("company_module.package_required"),
         }),

      expiryDate: z.preprocess(
         (val) => (val instanceof Date && !isNaN(val.getTime()) ? val : undefined),
         z
            .date({
               required_error: t("company_module.expiry_date_required"),
               invalid_type_error: t("company_module.expiry_date_invalid"),
            })
            .refine(
               (date) => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0); // ignore time
                  return date >= today;
               },
               {
                  message: t("company_module.expiry_date_future"),
               }
            )
      ),
      attendanceTimezone: z
         .string({
            required_error: t("company_module.attendance_timezone_required"),
         })
         .trim()
         .min(1, { message: t("company_module.attendance_timezone_required") }),
   });

export const guardTypeValidationSchema = (t: any, isEdit = false) =>
   z.object({
      title: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("guard_type_module.name_required"),
            })
            .min(5, { message: t("guard_type_module.name_min") })
            .max(50, { message: t("guard_type_module.name_max") })
            .regex(/^[A-Za-z\s]+$/, {
               message: t("guard_type_module.name_alpha_only"),
            })
      ),
   });

export const addGuardValidationSchema = (t: any) =>
   z.object({
      guardNumber: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const trimmed = String(val).trim();
            return trimmed || undefined;
         },
         z.string().max(50, { message: t("guard_module.guard_number_max") }).optional()
      ),

      name: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("guard_module.name_required"),
            })
            .trim()
            .min(2, { message: t("guard_module.name_min") })
            .max(50, { message: t("guard_module.name_max") })
            .regex(/^[a-zA-Z\s]+$/, {
               message: t("guard_module.name_invalid"),
            })
      ),

      email: z.preprocess(
         preprocessEmptyValue,
         z
            .string()
            .trim()
            .max(100, { message: t("guard_module.email_max") })
            .email({ message: t("guard_module.email_invalid") })
            .optional()
      ),

      mobile: z.preprocess(
         preprocessEmptyMobile,
         z
            .string()
            .trim()
            .refine(
               (val) => {
                  const subscriberDigits = val.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
                  return subscriberDigits.length >= 5;
               },
               { message: t("guard_module.phone_min") }
            )
            .refine(
               (val) => {
                  const subscriberDigits = val.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
                  return subscriberDigits.length <= 15;
               },
               { message: t("guard_module.phone_max") }
            )
            .optional()
      ),

      password: z.preprocess(
         (val) => (val === undefined || val === null ? "" : String(val).trim()),
         z.string().superRefine((val, ctx) => {
            if (!val) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("guard_module.password_required"),
               });
               return;
            }
            const error = getGuardPasswordValidationError(val, t);
            if (error) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: error,
               });
            }
         })
      ),

      gender: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.enum(["male", "female", "other"], {
            required_error: t("guard_module.gender_required"),
            invalid_type_error: t("guard_module.gender_enum"),
         })
      ),

      dateOfBirth: z.preprocess(
         (val) => {
            // If val is empty string, treat it as undefined
            if (val === "") return undefined;

            // If it's already a Date object, return it
            if (val instanceof Date) return val;

            // If it's a string, try to parse it
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({
               required_error: t("guard_module.dateOfBirth_required"),
               invalid_type_error: t("guard_module.dateOfBirth_invalid"),
            })
            .refine((val) => val < new Date(), {
               message: t("guard_module.dateOfBirth_must_be_past"),
            })
            .refine((val) => {
               const threshold = new Date();
               threshold.setHours(23, 59, 59, 999);
               threshold.setFullYear(threshold.getFullYear() - 18);
               return val <= threshold;
            }, {
               message: t("guard_module.dateOfBirth_must_be_18"),
            })
      ),

      address: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("guard_module.permanent_address_required"),
            })
            .trim()
            .min(2, { message: t("guard_module.permanent_address_min") })
            .max(255, { message: t("guard_module.permanent_address_max") })
      ),

      countryId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.permanent_address_country_required") })
      ),

      stateId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      cityId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressCountryId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressStateId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressCityId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      // street: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.street_required"),
      //   })
      //     .trim()
      //     .min(2, { message: t("guard_module.street_min") })
      //     .max(50, { message: t("guard_module.street_max") })
      // ),

      // zipcode: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.zipcode_required"),
      //   })
      //     .trim()
      //     .min(4, { message: t("guard_module.zipcode_min") })
      //     .max(10, { message: t("guard_module.zipcode_max") })
      //     .regex(/^[0-9A-Za-z\s-]+$/, {
      //       message: t("guard_module.zipcode_format"),
      //     })
      // ),

      // language: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.language_required"),
      //   })
      //     .min(2, { message: t("guard_module.language_min") })
      //     .max(50, { message: t("guard_module.language_max") })
      // ),

      guardType: z.preprocess(
         preprocessEmptyValue,
         z.string({
            required_error: t("guard_module.guard_type_required"),
         })
      ),

      joinDate: z.preprocess(
         (val) => {
            if (val === "") return undefined;
            if (val instanceof Date) return val;

            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({
               required_error: t("guard_module.join_date_required"),
               invalid_type_error: t("guard_module.join_date_invalid"),
            })
            .refine(
               (val) => {
                  const year = val.getFullYear();
                  return year >= 1950 && year <= 2031;
               },
               {
                  message: t("guard_module.join_date_year_range"),
               }
            )
      ),

      notes: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.notes_min") })
            .max(255, { message: t("guard_module.notes_max") })
            .optional()
      ),

      nationality: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.nationality_required") })
      ),

      civilId: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .length(12, { message: t("guard_module.civil_id_digits_max") }).regex(/^\d+$/, { message: t("guard_module.civil_id_format") })
            .optional()
      ),

      civilIdExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.civil_id_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.civil_id_expiry_future"),
            })
            .optional()
      ),

      passportNumber: z.preprocess(
         preprocessEmptyValue,
         z
            .string()
            .trim()
            .min(5, { message: t("guard_module.passport_number_min") })
            .max(20, { message: t("guard_module.passport_number_max") })
            .regex(/^[A-Za-z0-9]+$/, { message: t("guard_module.passport_number_format") })
            .optional()
      ),

      passportExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.passport_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.passport_expiry_future"),
            })
            .optional()
      ),

      drivingLicence: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(5, { message: t("guard_module.driving_licence_min") })
            .max(30, { message: t("guard_module.driving_licence_max") })
            .regex(/^[A-Za-z0-9]+$/, { message: t("guard_module.driving_licence_format") })
            .optional()
      ),

      drivingLicenceExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.driving_licence_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.driving_licence_expiry_future"),
            })
            .optional()
      ),

      presentAddressFull: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.present_address_min") })
            .max(255, { message: t("guard_module.present_address_max") })
            .optional()
      ),

      qualification: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.qualification_min") })
            .max(100, { message: t("guard_module.qualification_max") })
            .optional()
      ),

      experience: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const raw = String(val).trim();
            if (!/^\d+(\.\d{1,2})?$/.test(raw)) return raw;
            const num = Number(raw);
            return Number.isNaN(num) ? raw : num;
         },
         z.union([
            z.undefined(),
            z
               .number({ invalid_type_error: t("guard_module.experience_number") })
               .min(0, { message: t("guard_module.experience_min") })
               .max(60, { message: t("guard_module.experience_max") }),
            z.string().refine(() => false, { message: t("guard_module.experience_decimal") }),
         ])
            .optional()
      ),

      siteManagementId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("scheduling.site_required") })
      ),
      leavePolicyId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.leave_policy_required") })
      ),

      // coordinates: z
      //   .array(z.number())
      //   .length(2, { message: t("guard_module.coordinates_length") }),

      height: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const s = String(val).trim();
            return s === "" ? undefined : s;
         },
         z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, { message: t("guard_module.height_invalid") })
            .refine((val) => Number(val) > 0, { message: t("guard_module.height_invalid") })
            .refine((val) => Number(val) <= 272, { message: t("guard_module.height_max") })
            .optional()
      ),

      weight: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const s = String(val).trim();
            return s === "" ? undefined : s;
         },
         z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, { message: t("guard_module.weight_invalid") })
            .refine((val) => Number(val) > 0, { message: t("guard_module.weight_invalid") })
            .refine((val) => Number(val) <= 500, { message: t("guard_module.weight_max") })
            .optional()
      ),
      guardDocument: z
         .array(
            z.any().refine(
               (file) => {
                  // If no file is provided, it's valid (since it's optional)
                  if (!file) return true;

                  // For browser File objects
                  if (file instanceof File) {
                     return file.size <= 5 * 1024 * 1024; // 5MB in bytes
                  }

                  // For other file representations (e.g., from Node.js)
                  if (file.size) {
                     return file.size <= 5 * 1024 * 1024;
                  }

                  // If we can't determine size, assume invalid
                  return false;
               },
               {
                  message: t("guard_module.document_size_exceeded", { size: "5MB" }),
               }
            )
         )
         .max(5, { message: t("guard_module.max_5_images") })
         .optional()
         .refine(
            (files) => {
               // Optional: Add validation for total size if multiple files are allowed
               if (!files) return true;
               const totalSize = files.reduce((sum, file) => {
                  if (file instanceof File) return sum + file.size;
                  if (file.size) return sum + file.size;
                  return sum;
               }, 0);
               return totalSize <= 5 * 1024 * 1024;
            },
            {
               message: t("guard_module.total_documents_size_exceeded", { size: "5MB" }),
            }
         ),

      // guardDocument: z.array(
      //   z.object({
      //     name: z.string(),
      //     size: z.number(),
      //     type: z.string(),
      //     path: z.string(),
      //     thumbnail: z.string().nullable(),
      //   })
      // ).max(10, { message: t("guard_module.max_10_images") })
      //   .optional(),
   }).superRefine((data, ctx) => {
      const conditionalErrors = {
         ...getGuardConditionalPairErrors(data, t),
         ...getGuardConditionalExpiryErrors(data, t, { checkPassport: true }),
      };
      for (const [field, message] of Object.entries(conditionalErrors)) {
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message,
         });
      }
   });

export const updateGuardValidationSchema = (t: any) =>
   z.object({
      name: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("guard_module.name_required"),
            })
            .trim()
            .min(2, { message: t("guard_module.name_min") })
            .max(50, { message: t("guard_module.name_max") })
            .regex(/^[a-zA-Z\s]+$/, {
               message: t("guard_module.name_invalid"),
            })
      ),

      email: z.preprocess(
         preprocessEmptyValue,
         z
            .string()
            .trim()
            .max(100, { message: t("guard_module.email_max") })
            .email({ message: t("guard_module.email_invalid") })
            .optional()
      ),

      mobile: z.preprocess(
         preprocessEmptyMobile,
         z
            .string()
            .trim()
            .refine(
               (val) => {
                  const subscriberDigits = val.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
                  return subscriberDigits.length >= 5;
               },
               { message: t("guard_module.phone_min") }
            )
            .refine(
               (val) => {
                  const subscriberDigits = val.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
                  return subscriberDigits.length <= 15;
               },
               { message: t("guard_module.phone_max") }
            )
            .optional()
      ),

      guardNumber: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string({
               required_error: t("guard_module.guard_number_required"),
            })
            .min(1, { message: t("guard_module.guard_number_required") })
            .max(50, { message: t("guard_module.guard_number_max") })
      ),

      gender: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.enum(["male", "female", "other"], {
            required_error: t("guard_module.gender_required"),
            invalid_type_error: t("guard_module.gender_enum"),
         })
      ),

      dateOfBirth: z.preprocess(
         (val) => {
            // If val is empty string, treat it as undefined
            if (val === "") return undefined;

            // If it's already a Date object, return it
            if (val instanceof Date) return val;

            // If it's a string, try to parse it
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({
               required_error: t("guard_module.dateOfBirth_required"),
               invalid_type_error: t("guard_module.dateOfBirth_invalid"),
            })
            .refine((val) => val < new Date(), {
               message: t("guard_module.dateOfBirth_must_be_past"),
            })
            .refine((val) => {
               const threshold = new Date();
               threshold.setHours(23, 59, 59, 999);
               threshold.setFullYear(threshold.getFullYear() - 18);
               return val <= threshold;
            }, {
               message: t("guard_module.dateOfBirth_must_be_18"),
            })
      ),

      address: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("guard_module.permanent_address_required"),
            })
            .trim()
            .min(2, { message: t("guard_module.permanent_address_min") })
            .max(255, { message: t("guard_module.permanent_address_max") })
      ),

      countryId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.permanent_address_country_required") })
      ),

      stateId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      cityId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressCountryId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressStateId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      presentAddressCityId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string().optional()
      ),

      // stateId: z
      //   .string()
      //   .nonempty({ message: t("guard_module.state_required") }),

      // cityId: z
      //   .string()
      //   .nonempty({ message: t("guard_module.city_required") }),

      // street: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.street_required"),
      //   })
      //     .trim()
      //     .min(2, { message: t("guard_module.street_min") })
      //     .max(50, { message: t("guard_module.street_max") })
      // ),

      // zipcode: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.zipcode_required"),
      //   })
      //     .trim()
      //     .min(4, { message: t("guard_module.zipcode_min") })
      //     .max(10, { message: t("guard_module.zipcode_max") })
      //     .regex(/^[0-9A-Za-z\s-]+$/, {
      //       message: t("guard_module.zipcode_format"),
      //     })
      // ),

      // language: z.preprocess(
      //   (val) => val === "" ? undefined : val,
      //   z.string({
      //     required_error: t("guard_module.language_required"),
      //   })
      //     .min(2, { message: t("guard_module.language_min") })
      //     .max(50, { message: t("guard_module.language_max") })
      // ),

      guardType: z.preprocess(
         preprocessEmptyValue,
         z.string({
            required_error: t("guard_module.guard_type_required"),
         })
      ),

      joinDate: z.preprocess(
         (val) => {
            if (val === "") return undefined;
            if (val instanceof Date) return val;

            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z.date({
            required_error: t("guard_module.join_date_required"),
            invalid_type_error: t("guard_module.join_date_invalid"),
         })
            .refine(
               (val) => {
                  const year = val.getFullYear();
                  return year >= 1950 && year <= 2031;
               },
               {
                  message: t("guard_module.join_date_year_range"),
               }
            ).optional()
      ),

      notes: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.notes_min") })
            .max(255, { message: t("guard_module.notes_max") })
            .optional()
      ),

      nationality: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.nationality_required") })
      ),

      civilId: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .length(12, { message: t("guard_module.civil_id_digits_max") }).regex(/^\d+$/, { message: t("guard_module.civil_id_format") })
            .optional()
      ),

      civilIdExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.civil_id_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.civil_id_expiry_future"),
            })
            .optional()
      ),

      passportNumber: z.preprocess(
         preprocessEmptyValue,
         z
            .string()
            .trim()
            .min(5, { message: t("guard_module.passport_number_min") })
            .max(20, { message: t("guard_module.passport_number_max") })
            .regex(/^[A-Za-z0-9]+$/, { message: t("guard_module.passport_number_format") })
            .optional()
      ),

      passportExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.passport_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.passport_expiry_future"),
            })
            .optional()
      ),

      drivingLicence: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(5, { message: t("guard_module.driving_licence_min") })
            .max(30, { message: t("guard_module.driving_licence_max") })
            .regex(/^[A-Za-z0-9]+$/, { message: t("guard_module.driving_licence_format") })
            .optional()
      ),

      drivingLicenceExpiryDate: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            if (val instanceof Date) return val;
            const parsed = Date.parse(val as string);
            return isNaN(parsed) ? undefined : new Date(parsed);
         },
         z
            .date({ invalid_type_error: t("guard_module.driving_licence_expiry_invalid") })
            .refine((val) => val >= new Date(new Date().setHours(0, 0, 0, 0)), {
               message: t("guard_module.driving_licence_expiry_future"),
            })
            .optional()
      ),

      presentAddressFull: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.present_address_min") })
            .max(255, { message: t("guard_module.present_address_max") })
            .optional()
      ),

      qualification: z.preprocess(
         (val) => (val === "" || val === undefined || val === null ? undefined : String(val).trim()),
         z
            .string()
            .min(2, { message: t("guard_module.qualification_min") })
            .max(100, { message: t("guard_module.qualification_max") })
            .optional()
      ),

      experience: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const raw = String(val).trim();
            if (!/^\d+(\.\d{1,2})?$/.test(raw)) return raw;
            const num = Number(raw);
            return Number.isNaN(num) ? raw : num;
         },
         z.union([
            z.undefined(),
            z
               .number({ invalid_type_error: t("guard_module.experience_number") })
               .min(0, { message: t("guard_module.experience_min") })
               .max(60, { message: t("guard_module.experience_max") }),
            z.string().refine(() => false, { message: t("guard_module.experience_decimal") }),
         ])
            .optional()
      ),

      siteManagementId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("scheduling.site_required") })
      ),
      leavePolicyId: z.preprocess(
         preprocessEmptyValue,
         z.string({ required_error: t("guard_module.leave_policy_required") })
      ),

      // coordinates: z
      //   .array(z.number())
      //   .length(2, { message: t("guard_module.coordinates_length") }),

      height: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const s = String(val).trim();
            return s === "" ? undefined : s;
         },
         z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, { message: t("guard_module.height_invalid") })
            .refine((val) => Number(val) > 0, { message: t("guard_module.height_invalid") })
            .refine((val) => Number(val) <= 272, { message: t("guard_module.height_max") })
            .optional()
      ),

      weight: z.preprocess(
         (val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            const s = String(val).trim();
            return s === "" ? undefined : s;
         },
         z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, { message: t("guard_module.weight_invalid") })
            .refine((val) => Number(val) > 0, { message: t("guard_module.weight_invalid") })
            .refine((val) => Number(val) <= 500, { message: t("guard_module.weight_max") })
            .optional()
      ),

      guardDocument: z
         .array(
            z.any().refine(
               (file) => {
                  if (!file) return true;

                  // If file has a size (newly uploaded), validate its size
                  if (typeof file.size !== "undefined" && file.size !== null) {
                     return file.size <= 5 * 1024 * 1024; // 5MB limit
                  }

                  // If file.size is undefined/null, assume it's an existing file — skip validation
                  return true;
               },
               {
                  message: t("guard_module.document_size_exceeded", { size: "5MB" }),
               }
            )
         )
         .max(5, { message: t("guard_module.max_5_images") })
         .optional()
         .refine(
            (files) => {
               if (!files) return true;

               // Calculate total size **only for files that have a size defined**
               const totalSize = files.reduce((sum, file) => {
                  if (typeof file.size !== "undefined" && file.size !== null) {
                     return sum + file.size;
                  }
                  return sum;
               }, 0);

               return totalSize <= 5 * 1024 * 1024; // Total size limit (optional as per your use-case)
            },
            {
               message: t("guard_module.total_documents_size_exceeded", { size: "5MB" }),
            }
         ),

      // guardDocument: z.array(z.any()).max(10, { message: t("guard_module.max_10_images") }),
   }).superRefine((data, ctx) => {
      const conditionalErrors = {
         ...getGuardConditionalPairErrors(data, t),
         ...getGuardConditionalExpiryErrors(data, t, { checkPassport: true }),
      };
      for (const [field, message] of Object.entries(conditionalErrors)) {
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message,
         });
      }
   });

export const changeEmailSettingValidationSchema = (t: any) => {
   return z.object({
      senderName: z
         .string()
         .trim()
         .nonempty({ message: t("email_setting.senderName_required") })
         .max(100, { message: t("email_setting.senderName_max_length") }),
      senderEmail: z
         .string()
         .trim()
         .superRefine((val, ctx) => {
            if (!val || val.trim().length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.senderEmail_required"),
               });
               return;
            }
            const emailValidation = z.string().email();
            if (!emailValidation.safeParse(val).success) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.senderEmail_invalid"),
               });
            }
         }),
      smtpDriver: z
         .string()
         .trim()
         .nonempty({ message: t("email_setting.smtpDriver_required") })
         .max(20, { message: t("email_setting.smtpDriver_max_length") }),
      smtpHost: z
         .string()
         .trim()
         .max(255, { message: t("email_setting.smtpHost_max_length") })
         .superRefine((val, ctx) => {
            if (!val || val.trim().length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpHost_required"),
               });
               return;
            }
            const hostRegex =
               /^(([a-zA-Z0-9]|[a-zA-Z0-9][a-zA-Z0-9\-]*[a-zA-Z0-9])\.)*([A-Za-z0-9]|[A-Za-z0-9][A-Za-z0-9\-]*[A-Za-z0-9])$/;
            if (!hostRegex.test(val)) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpHost_invalid"),
               });
            }
         }),
      smtpUsername: z
         .string()
         .trim()
         .nonempty({ message: t("email_setting.smtpUsername_required") })
         .max(255, { message: t("email_setting.smtpUsername_max_length") }),
      smtpPassword: z
         .string()
         .trim()
         .nonempty({ message: t("email_setting.smtpPassword_required") })
         .max(128, { message: t("email_setting.smtpPassword_max_length") }),
      smtpEncryption: z
         .string()
         .trim()
         .superRefine((val, ctx) => {
            if (!val || val.trim().length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpEncryption_required"),
               });
               return;
            }
            if (!["tls", "ssl", "none"].includes(val.toLowerCase())) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpEncryption_invalid"),
               });
            }
         }),
      smtpPort: z
         .string()
         .trim()
         .superRefine((val, ctx) => {
            if (!val || val.trim().length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpPort_required"),
               });
               return;
            }

            if (!/^\d+$/.test(val)) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpPort_must_be_number"),
               });
               return;
            }

            const portNum = Number(val);
            if (portNum > 65535) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpPort_max_value"),
               });
               return;
            }
            if (![25, 465, 587, 2525].includes(portNum)) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("email_setting.smtpPort_common_ports"),
               });
            }
         }),
   });
};

export const siteValidationSchema = (t: any) =>
   z.object({
      name: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.name_required") })
            .trim()
            .min(2, { message: t("site.name_min") })
            .max(50, { message: t("site.name_max") })
            .regex(/^[a-zA-Z0-9\s]+$/, {
               message: t("site.site_name_no_special_chars"),
            })
            .refine((value) => /[a-zA-Z]/.test(value), {
               message: t("site.site_must_include_letter"),
            })
      ),

      email: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.email_required") })
            .trim()
            .email({ message: t("site.email_invalid") })
      ),

      mobile: z.preprocess(
         preprocessEmptyMobile,
         z
            .string({ required_error: t("site.mobile_required") })
            .trim()
            .min(8, { message: t("site.mobile_min") })
            .max(20, { message: t("site.mobile_max") })
            .refine(isSiteMobileNumberValid, { message: t("site.mobile_invalid") })
      ),

      password: z.preprocess(
         (val) => (val === undefined || val === null ? "" : String(val).trim()),
         z.string().superRefine((val, ctx) => {
            if (!val) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("guard_module.password_required"),
               });
               return;
            }
            const error = getGuardPasswordValidationError(val, t);
            if (error) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: error,
               });
            }
         })
      ),

      address: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.address_required") })
            .trim()
            .min(2, { message: t("site.address_min") })
            .max(255, { message: t("site.address_max_length") })
      ),

      countryId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string({ required_error: t("site.country_required") })
      ),

      latitude: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.latitude_required") })
            .trim()
            .refine((val) => !Number.isNaN(Number(val)) && Number(val) >= -90 && Number(val) <= 90, {
               message: t("site.latitude_invalid"),
            })
      ),

      longitude: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.longitude_required") })
            .trim()
            .refine((val) => !Number.isNaN(Number(val)) && Number(val) >= -180 && Number(val) <= 180, {
               message: t("site.longitude_invalid"),
            })
      ),

      allowedRadius: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.allowed_radius_required") })
            .trim()
            .refine((val) => {
               const km = Number(val.replace(",", "."));
               return Number.isFinite(km) && km >= MIN_RADIUS_KM && km <= MAX_RADIUS_KM;
            }, {
               message: t("site.allowed_radius_invalid"),
            })
      ),

      // stateId: z
      //   .string()
      //   .nonempty({ message: t("site.state_required") }),

      // cityId: z
      //   .string()
      //   .nonempty({ message: t("site.city_required") }),
   });

export const siteEditValidationSchema = (t: any) =>
   z.object({
      name: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.name_required") })
            .trim()
            .min(2, { message: t("site.name_min") })
            .max(50, { message: t("site.name_max") })
            .regex(/^[a-zA-Z0-9\s]+$/, {
               message: t("site.site_name_no_special_chars"),
            })
            .refine((value) => /[a-zA-Z]/.test(value), {
               message: t("site.site_must_include_letter"),
            })
      ),

      email: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.email_required") })
            .trim()
            .email({ message: t("site.email_invalid") })
      ),

      mobile: z.preprocess(
         preprocessEmptyMobile,
         z
            .string({ required_error: t("site.mobile_required") })
            .trim()
            .min(8, { message: t("site.mobile_min") })
            .max(20, { message: t("site.mobile_max") })
            .refine(isSiteMobileNumberValid, { message: t("site.mobile_invalid") })
      ),

      address: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.address_required") })
            .trim()
            .min(2, { message: t("site.address_min") })
            .max(255, { message: t("site.address_max_length") })
      ),

      countryId: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z.string({ required_error: t("site.country_required") })
      ),

      latitude: z.string().optional(),
      longitude: z.string().optional(),

      allowedRadius: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({ required_error: t("site.allowed_radius_required") })
            .trim()
            .refine((val) => {
               const km = Number(val.replace(",", "."));
               return Number.isFinite(km) && km >= MIN_RADIUS_KM && km <= MAX_RADIUS_KM;
            }, {
               message: t("site.allowed_radius_invalid"),
            })
      ),

      // stateId: z
      //   .string()
      //   .nonempty({ message: t("site.state_required") }),

      // cityId: z
      //   .string()
      //   .nonempty({ message: t("site.city_required") }),
   })
      .superRefine((data, ctx) => {
         const latStr = (data.latitude ?? "").trim();
         const lngStr = (data.longitude ?? "").trim();
         const hasLat = latStr !== "";
         const hasLng = lngStr !== "";
         if (hasLat !== hasLng) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("site.latitude_longitude_both"),
               path: ["latitude"],
            });
            return;
         }
         if (hasLat && hasLng) {
            const lat = Number(latStr);
            const lng = Number(lngStr);
            if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("site.latitude_invalid"),
                  path: ["latitude"],
               });
            }
            if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("site.longitude_invalid"),
                  path: ["longitude"],
               });
            }
         }
      });

const shiftNameSchema = (t: any) =>
   z
      .string()
      .trim()
      .min(2, { message: t("shifting.shift_name_min") })
      .max(100, { message: t("shifting.shift_name_max") })
      // Allow Custom HH:mm-HH:mm names (colons, hyphen, parentheses)
      .regex(/^[a-zA-Z0-9\s:_().-]+$/, {
         message: t("shifting.shift_name_no_special_chars"),
      })
      .refine((val) => val.trim() !== "", {
         message: t("shifting.shift_name_required"),
      });

export const shiftingAddValidationSchema = (t: any) =>
   z
      .object({
         siteId: z.string().nonempty({ message: t("shifting.site_required") }),
         shiftName: shiftNameSchema(t),
         startTime: z.string().nonempty({ message: t("shifting.start_time_required") }),
         endTime: z.string().nonempty({ message: t("shifting.end_time_required") }),
         // description: z
         //   .string()
         //   .trim()
         //   .max(500, { message: t("shifting.description_max") })
         //   .optional()
      })
      .refine((data) => data.startTime !== data.endTime, {
         message: t("shifting.start_end_time_not_same"),
         path: ["endTime"],
      });
// });

export const shiftingEditValidationSchema = (t: any) =>
   z.object({
      shiftName: shiftNameSchema(t),
      startTime: z.string().nonempty({ message: t("shifting.start_time_required") }),
      endTime: z.string().nonempty({ message: t("shifting.end_time_required") }),
      // description: z
      //   .string()
      //   .trim()
      //   .max(500, { message: t("shifting.description_max") })
      //   .optional()
   });

export const changeCompanySettingValidationSchema = (t: any) =>
   z.object({
      companyName: z
         .string()
         .trim()
         .min(2, { message: t("company_setting.company_name_min_length") })
         .max(100, { message: t("company_setting.company_name_max_length") })
         .refine((val) => val !== "", {
            message: t("company_setting.company_name_required"),
         }),

      address: z
         .string()
         .trim()
         .min(2, { message: t("site.address_min") })
         .max(255, { message: t("site.address_max_length") })
         .refine((val) => val !== "", {
            message: t("site.address_required"),
         }),

      countryId: z
         .string()
         .trim()
         .nonempty({ message: t("site.country_required") }),

      zipcode: z
         .string()
         .trim()
         .min(4, { message: t("company_setting.zipcode_min") })
         .max(10, { message: t("company_setting.zipcode_max") })
         .refine((val) => val !== "", {
            message: t("company_setting.zipcode_required"),
         }),
      attendanceTimezone: z
         .string({
            required_error: t("company_setting.attendance_timezone_required"),
         })
         .trim()
         .min(1, { message: t("company_setting.attendance_timezone_required") }),
   });

export const instructionAddValidationSchema = (t: any) =>
   z.object({
      site: z.string().nonempty({ message: t("instruction.instruction_site_required") }),
      title: z
         .string()
         .trim()
         .min(2, { message: t("instruction.instruction_name_min") })
         .max(255, { message: t("instruction.instruction_name_max") })
         .refine((val) => val !== "", {
            message: t("instruction.instruction_name_required"),
         }),
      description: z
         .string()
         .trim()
         .max(500, { message: t("instruction.description_max") }) // optional: keep max
         .superRefine((val, ctx) => {
            const clean = DOMPurify.sanitize(val, { ALLOWED_TAGS: [] }).trim();

            if (clean.length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("instruction.description_required"),
               });
            } else if (clean.length < 10) {
               ctx.addIssue({
                  code: z.ZodIssueCode.too_small,
                  type: "string",
                  minimum: 10,
                  inclusive: true,
                  message: t("instruction.description_min"),
               });
            }
         }),
   });

export const instructionEditValidationSchema = (t: any) =>
   z.object({
      title: z
         .string()
         .trim()
         .min(2, { message: t("instruction.instruction_name_min") })
         .max(255, { message: t("instruction.instruction_name_max") })
         .refine((val) => val !== "", {
            message: t("instruction.instruction_name_required"),
         }),
      description: z
         .string()
         .trim()
         .max(500, { message: t("instruction.description_max") }) // optional: keep max
         .superRefine((val, ctx) => {
            const clean = DOMPurify.sanitize(val, { ALLOWED_TAGS: [] }).trim();

            if (clean.length === 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("instruction.description_required"),
               });
            } else if (clean.length < 10) {
               ctx.addIssue({
                  code: z.ZodIssueCode.too_small,
                  type: "string",
                  minimum: 10,
                  inclusive: true,
                  message: t("instruction.description_min"),
               });
            }
         }),
   });

export const schedulingValidationSchema = (t: any, companyTimezone?: string) =>
   z
      .object({
         assigneeUserType: z.coerce.number().optional(),
         assigneeId: z.string().trim(),
         siteId: z
            .string()
            .trim()
            .min(1, { message: t("scheduling.site_required") }),
         shiftId: z
            .string()
            .trim()
            .min(1, { message: t("scheduling.shift_required") }),
         fromDate: z
            .string()
            .trim()
            .min(1, { message: t("scheduling.from_date_required") })
            .refine(
               (dateString) => {
                  const date = parseLocalYYYYMMDD(dateString);
                  if (!date) return false;
                  const today = getTodayInTimezone(companyTimezone);
                  return date >= today;
               },
               { message: t("scheduling.from_date_cannot_be_past") }
            ),
         toDate: z
            .string()
            .trim()
            .min(1, { message: t("scheduling.to_date_required") })
            .refine(
               (dateString) => {
                  const date = parseLocalYYYYMMDD(dateString);
                  if (!date) return false;
                  const today = getTodayInTimezone(companyTimezone);
                  return date >= today;
               },
               { message: t("scheduling.to_date_cannot_be_past") }
            ),
         instructions: z.array(z.string().trim()).optional(),
         // .min(1, { message: t("scheduling.instruction_required") })
      })
      .superRefine((data, ctx) => {
         if (data.assigneeId?.trim()) return;
         const isSiteSupervisor =
            Number(data.assigneeUserType) === UserType.SITE_SUPERVISOR;
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["assigneeId"],
            message: isSiteSupervisor
               ? t("scheduling.site_supervisor_required") || "Site Supervisor is required"
               : t("scheduling.guard_required") || "Employee is required",
         });
      });

export const schedulingEditValidationSchema = (t: any) =>
   z.object({
      schedulingId: z
         .string()
         .trim()
         .min(1, { message: t("scheduling.scheduling_id_required") }),
      assigneeUserType: z.coerce.number().optional(),
      assigneeId: z.string().trim().optional(),
      siteId: z.string().trim().optional(),
      shiftId: z
         .string()
         .trim()
         .min(1, { message: t("scheduling.shift_required") }),
      fromDate: z.string().trim().optional(),
      toDate: z.string().trim().optional(),
      instructions: z.array(z.string().trim()).optional(),
   });

/*
 * Legacy annual leave settings validation (annualPaidLeave, annualCompOffsLeave, annualFloaterLeave).
export const leaveSettingValidationSchema = (t: any) =>
   z.object({
      annualPaidLeave: z
         .number({
            required_error: t("leavesetting.annualpaidleave_required"),
            invalid_type_error: t("leavesetting.annualpaidleave_required"),
         })
         .min(0, { message: t("leavesetting.annualpaidleave_min") })
         .max(365, { message: t("leavesetting.annualpaidleave_max") }),
      annualCompOffsLeave: z
         .number({
            required_error: t("leavesetting.annualcompoffsleave_required"),
            invalid_type_error: t("leavesetting.annualcompoffsleave_required"),
         })
         .min(0, { message: t("leavesetting.annualcompoffsleave_min") })
         .max(365, { message: t("leavesetting.annualcompoffsleave_max") }),
      annualFloaterLeave: z
         .number({
            required_error: t("leavesetting.annualfloaterleave_required"),
            invalid_type_error: t("leavesetting.annualfloaterleave_required"),
         })
         .min(0, { message: t("leavesetting.annualfloaterleave_min") })
         .max(365, { message: t("leavesetting.annualfloaterleave_max") }),
   });
 */

const richTextDescriptionRequiredSchema = (requiredMessage: string) =>
   z.object({
      description: z
         .string()
         .nonempty({ message: requiredMessage })
         .refine(
            (value) => {
               const cleanValue = DOMPurify.sanitize(value, { ALLOWED_TAGS: [] }).trim();
               return cleanValue.length > 0;
            },
            { message: requiredMessage }
         ),
   });

export const LeavePolicyValidationSchema = z.object({
   description: z
      .string()
      .nonempty({ message: "Description is required." })
      .refine(
         (value) => {
            const cleanValue = DOMPurify.sanitize(value, { ALLOWED_TAGS: [] }).trim();
            return cleanValue.length > 0;
         },
         { message: "Description is required." }
      ),
});

export const leavePolicyValidationSchema = (t: (key: string) => string) =>
   richTextDescriptionRequiredSchema(t("leavePolicy.description_required"));

/** CMS (Privacy / Terms / EULA) rich-text body — same rules as leave policy, CMS-specific i18n key. */
export const cmsContentValidationSchema = (t: (key: string) => string) =>
   richTextDescriptionRequiredSchema(t("cms.description_required"));

export const leaveRejectValidationSchema = (t: any) => {
   return z.object({
      rejectionReason: z
         .string()
         .trim()
         .min(5, { message: t("leave.rejectionReason_min") })
         .max(500, { message: t("leave.rejectionReason_max") })
         .refine((val) => val !== "", {
            message: t("leave.rejectionReason_required"),
         }),
   });
};

export const attendanceApprovalRejectValidationSchema = (t: any) => {
   return z
      .object({
         rejectionReason: z
            .string()
            .trim()
            .min(2, { message: t("attendance.approval_rejection_reason_min") })
            .max(500, { message: t("attendance.approval_rejection_reason_max") })
            .refine((val) => val !== "", {
               message: t("attendance.approval_rejection_reason_required"),
            }),
         rejectionActionType: z.coerce
            .number({
               required_error: t("attendance.approval_rejection_action_required"),
               invalid_type_error: t("attendance.approval_rejection_action_invalid"),
            })
            .refine((val) => [1, 2, 3].includes(val), {
               message: t("attendance.approval_rejection_action_invalid"),
            }),
         penaltyOptionId: z.string().optional(),
         penaltyAmount: z.string().optional(),
      })
      .superRefine((data, ctx) => {
         if (data.rejectionActionType === 3) {
            if (!(data.penaltyOptionId ?? "").trim()) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("penalty.penalty_option_required") || "Penalty option is required.",
                  path: ["penaltyOptionId"],
               });
            }
            const amount = (data.penaltyAmount ?? "").trim();
            if (!amount) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("attendance.approval_penalty_amount_required"),
                  path: ["penaltyAmount"],
               });
               return;
            }
            if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("attendance.approval_penalty_amount_format"),
                  path: ["penaltyAmount"],
               });
               return;
            }
            const parsed = Number(amount);
            if (parsed <= 0) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("attendance.approval_penalty_amount_positive"),
                  path: ["penaltyAmount"],
               });
            }
         }
      });
};

export const manualEntryRejectValidationSchema = (t: (key: string) => string) => {
   return z.object({
      requestId: z.string().min(1),
      rejectionReason: z
         .string()
         .trim()
         .min(2, { message: t("attendance.approval_rejection_reason_min") })
         .max(500, { message: t("attendance.approval_rejection_reason_max") })
         .refine((val) => val !== "", {
            message: t("attendance.approval_rejection_reason_required"),
         }),
   });
};

export const manualClockInUpdateValidationSchema = (t: any) => {
   return z.object({
      attendanceId: z
         .string()
         .trim()
         .refine((val) => val !== "", {
            message: t("attendance.attendanceId_required"),
         }),
      time: z
         .string()
         .trim()
         .min(1, { message: t("attendance.time_required") }),
   });
};

export const manualCreateAttendanceValidationSchema = (t: any) => {
   const optionalTime = z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined))
      .refine(
         (value) => value === undefined || /^([01]\d|2[0-3]):([0-5]\d)$/.test(value),
         { message: t("attendance.time_format_invalid") }
      );

   return z
      .object({
         schedulingId: z
            .string()
            .trim()
            .refine((val) => val !== "", {
               message: t("attendance.schedulingId_required"),
            }),
         guardId: z
            .string()
            .trim()
            .refine((val) => val !== "", {
               message: t("attendance.guardId_required"),
            }),
         date: z
            .string()
            .trim()
            .min(1, { message: t("attendance.date_required") }),
         checkInTime: optionalTime,
         checkOutTime: optionalTime,
      })
      .superRefine((data, ctx) => {
         if (!data.checkInTime && !data.checkOutTime) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("attendance.at_least_one_time_required"),
               path: ["checkInTime"],
            });
            return;
         }

         if (data.checkOutTime && !data.checkInTime) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("attendance.check_in_required_for_check_out"),
               path: ["checkInTime"],
            });
            return;
         }

         if (
            data.checkInTime &&
            data.checkOutTime &&
            data.checkOutTime <= data.checkInTime
         ) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("attendance.checkout_after_checkin"),
               path: ["checkOutTime"],
            });
         }
      });
};

export const payRollValidationSchema = (t: any, minDateLimit?: string) => {
   return z.object({
      guardId: z
         .string({
            required_error: t("payroll.guard_required"),
         })
         .trim()
         .refine((val) => val !== "", {
            message: t("payroll.guard_required"),
         }),

      basicWage: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("payroll.basic_wage_required"),
               }),
            z.number({
               invalid_type_error: t("payroll.basic_wage_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val) && val >= 0, {
            message: t("payroll.basic_wage_must_be_positive"),
         }),

      grossWage: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("payroll.gross_wage_required"),
               }),
            z.number({
               invalid_type_error: t("payroll.gross_wage_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val) && val >= 0, {
            message: t("payroll.gross_wage_must_be_positive"),
         }),

      netWage: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("payroll.net_wage_required"),
               }),
            z.number({
               invalid_type_error: t("payroll.net_wage_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val) && val >= 0, {
            message: t("payroll.net_wage_must_be_positive"),
         }),

      hourlyWage: z.any().optional(),
      overTimeWage: z.any().optional(),
      effectedDate: z
         .string({
            required_error: t("payroll.effected_date_required"),
         })
         .trim()
         .regex(/^\d{4}-\d{2}$/, {
            message: t("payroll.invalid_date_format"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.effected_date_required"),
         })
         .refine(
            (val) => {
               if (!minDateLimit || !val) return true;
               const [selYear, selMonth] = val.split("-").map(Number);
               const [minYear, minMonth] = minDateLimit.split("-").map(Number);
               if (selYear < minYear || (selYear === minYear && selMonth < minMonth)) return false;
               return true;
            },
            {
               message: t("payroll.effected_date_cannot_be_before_limit", { limit: minDateLimit }),
            }
         ),

      // taxDeductions: z
      //    .number({
      //       invalid_type_error: t("payroll.tax_deductions_must_be_number"),
      //    })
      //    .min(0, t("payroll.tax_deductions_must_be_positive"))
      //    .optional(),

      // taxDeductionsType: z.number().int().min(1).max(2).optional(),

      pfContribution: z
         .number({
            invalid_type_error: t("payroll.pf_contribution_must_be_number"),
         })
         .min(0, t("payroll.pf_contribution_must_be_positive"))
         .optional(),

      pfContributionType: z.number().int().min(1).max(2).optional(),

      accountNumber: z
         .string({
            required_error: t("payroll.account_number_required"),
         })
         .trim()
         .min(9, t("payroll.account_number_min"))
         .max(18, t("payroll.account_number_max"))
         .regex(/^[0-9]+$/, {
            message: t("payroll.account_number_numeric"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.account_number_required"),
         }),

      accountHolderName: z
         .string({
            required_error: t("payroll.account_holder_name_required"),
         })
         .trim()
         .min(2, t("payroll.account_holder_name_min"))
         .max(55, t("payroll.account_holder_name_max"))
         .regex(/^[A-Za-z\s]+$/, {
            message: t("payroll.account_holder_name_alpha_only"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.account_holder_name_required"),
         }),

      bankName: z
         .string({
            required_error: t("payroll.bank_name_required"),
         })
         .trim()
         .min(2, t("payroll.bank_name_min"))
         .max(55, t("payroll.bank_name_max"))
         .regex(/^[A-Za-z0-9\s]+$/, {
            message: t("payroll.bank_name_alpha_only"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.bank_name_required"),
         }),

      swiftCode: z
         .string({
            required_error: t("payroll.swift_code_required"),
         })
         .trim()
         .min(8, t("payroll.swift_code_min"))
         .max(16, t("payroll.swift_code_max"))
         .regex(/^[A-Za-z0-9]+$/, {
            message: t("payroll.swift_code_alpha_numeric_only"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.swift_code_required"),
         }),
      notes: z.string().optional(),
   });
};

export const releaseSalaryValidationSchema = (t: any) => {
   return z.object({
      overtimeMinutes: z
         .number({ required_error: t("salary.overtime_minutes_required") })
         .min(0, t("salary.overtime_minutes_min"))
         .max(99999, t("salary.overtime_minutes_max")),

      bonus: z.number().optional(),
      accountNumber: z
         .string({
            required_error: t("payroll.account_number_required"),
         })
         .trim()
         .min(9, t("payroll.account_number_min"))
         .max(18, t("payroll.account_number_max"))
         .regex(/^[0-9]+$/, {
            message: t("payroll.account_number_numeric"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.account_number_required"),
         }),

      accountHolderName: z
         .string({
            required_error: t("payroll.account_holder_name_required"),
         })
         .trim()
         .min(2, t("payroll.account_holder_name_min"))
         .max(55, t("payroll.account_holder_name_max"))
         .refine((val) => val !== "", {
            message: t("payroll.account_holder_name_required"),
         })
         .optional(),

      bankName: z
         .string({
            required_error: t("payroll.bank_name_required"),
         })
         .trim()
         .min(2, t("payroll.bank_name_min"))
         .max(55, t("payroll.bank_name_max"))
         .regex(/^[A-Za-z0-9\s]+$/, {
            message: t("payroll.bank_name_alpha_only"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.bank_name_required"),
         }),

      swiftCode: z
         .string({
            required_error: t("payroll.swift_code_required"),
         })
         .trim()
         .min(8, t("payroll.swift_code_min"))
         .max(16, t("payroll.swift_code_max"))
         .regex(/^[A-Za-z0-9]+$/, {
            message: t("payroll.swift_code_alpha_numeric_only"),
         })
         .refine((val) => val !== "", {
            message: t("payroll.swift_code_required"),
         }),
   });
};

export const editLeaveValidationSchema = (t: any) =>
   z.object({
      assigneeId: z.string().trim().min(1, { message: t("scheduling.guard_required") }),
      companyLeaveTypeId: z
         .string()
         .trim()
         .min(1, { message: t("leave.leave_type_required") })
         .regex(/^[a-f\d]{24}$/i, { message: t("leave.leave_type_required") }),
      reason: z.string().optional(),
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
   });

export const applyLeaveValidationSchema = (t: any) =>
   z.object({
      assigneeId: z.string().trim().min(1, { message: t("scheduling.guard_required") }),
      companyLeaveTypeId: z
         .string()
         .trim()
         .min(1, { message: t("leave.leave_type_required") })
         .regex(/^[a-f\d]{24}$/i, { message: t("leave.leave_type_required") }),
      reason: z
         .string()
         .trim()
         .min(5, { message: t("leave.rejectionReason_min") })
         .max(500, { message: t("leave.rejectionReason_max") })
         .refine((val) => val !== "", {
            message: t("leave.rejectionReason_required"),
         }),
      fromDate: z
         .string()
         .trim()
         .min(1, { message: t("scheduling.from_date_required") })
         .refine((val) => {
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
            if (!m) return false;
            const y = Number(m[1]);
            const mo = Number(m[2]) - 1;
            const d = Number(m[3]);
            const parsed = new Date(y, mo, d);
            if (parsed.getFullYear() !== y || parsed.getMonth() !== mo || parsed.getDate() !== d) {
               return false;
            }
            parsed.setHours(0, 0, 0, 0);
            const ref = new Date();
            const maxEnd = new Date(ref.getFullYear(), ref.getMonth() + 4, 0);
            maxEnd.setHours(0, 0, 0, 0);
            return parsed <= maxEnd;
         }, { message: t("leave.from_date_within_three_months") }),
      toDate: z.string().trim().min(1, { message: t("scheduling.to_date_required") }),
   });

export const taskAddValidationSchema = (t: any, companyTimezone?: string) =>
   z
      .object({
         userType: z
            .preprocess(
               (val) => (val === undefined || val === null ? UserType.GUARD : Number(val)),
               z.nativeEnum(UserType)
            )
            .optional(),
         guardId: z.string().trim().optional(),
         siteSupervisorId: z.string().trim().optional(),
         scheduleId: z.string().trim().optional(),
         priority: z
            .preprocess(
               (val) => (val === undefined || val === null ? TaskPriority.MEDIUM : Number(val)),
               z.nativeEnum(TaskPriority)
            )
            .optional()
            .default(2),
         daysOfWeek: z
            .array(z.number().int().min(0).max(6))
            .max(7)
            .refine((arr) => arr.length === new Set(arr).size, {
               message: "daysOfWeek must contain unique integers between 0 and 6 only",
            })
            .optional(),
         // guardId: z
         //   .string({
         //     required_error: t("task.guard_required"),
         //   })
         //   .min(1, t("task.guard_required"))
         //   .refine((val) => /^[a-f\d]{24}$/i.test(val), {
         //     message: t("task.guard_invalid"),
         //   }),

         title: z
            .string({
               required_error: t("task.title_required"),
            })
            .trim()
            .min(1, { message: t("task.title_required") })
            .max(100, { message: t("task.title_max") })
            .refine(val => val.length === 0 || val.length >= 5, { message: t("task.title_min") }),
         startDate: z.string().min(1, t("task.start_date_required")),
         // .refine((dateString) => {
         //   if (!dateString) return true;
         //   const date = new Date(dateString);
         //   const today = new Date();
         //   today.setHours(0, 0, 0, 0); // start of today
         //   return date >= today;
         // }, {
         //   message: t("task.start_date_cannot_be_past"),
         // }),

         endDate: z.preprocess(preprocessEmptyValue, z.string().optional()),
         // .refine(
         //    (dateString) => {
         //       if (!dateString) return true;
         //       const date = parseLocalYYYYMMDD(dateString);
         //       if (!date) return false;
         //       const today = getTodayInTimezone(companyTimezone);
         //       console.log("Validating endDate:", { date, today });
         //       return date >= today;
         //    },
         //    {
         //       message: t("task.end_date_cannot_be_past"),
         //    }
         // ),
         type: z.preprocess(
            (val) => (val === undefined || val === null ? TaskType.WEEKLY : Number(val)),
            z.nativeEnum(TaskType)
         ).optional(),

         // description: z.string().optional(),
         description: z
            .string({
               required_error: t("task.description_required"),
            })
            .trim()
            .min(1, { message: t("task.description_required") })
            .max(1000, { message: t("task.description_max") })
            .refine(val => val.length === 0 || val.length >= 10, { message: t("task.description_min") }),

         // taskDocument: z.array(z.any()).optional(),
         //   taskDocument: z.array(
         //     z.any().refine((file) => {
         //       // If no file is provided, it's valid (since it's optional)
         //       if (!file) return true;

         //       // For browser File objects
         //       if (file instanceof File) {
         //         return file.size <= 5 * 1024 * 1024; // 5MB in bytes
         //       }

         //       // For other file representations (e.g., from Node.js)
         //       if (file.size) {
         //         return file.size <= 5 * 1024 * 1024;
         //       }

         //       // If we can't determine size, assume invalid
         //       return false;
         //     }, {
         //       message: t("task.document_size_exceeded", { size: "5MB" })
         //     })
         //   )
         //     .optional()
         //     .refine((files) => {
         //       // Optional: Add validation for total size if multiple files are allowed
         //       if (!files) return true;
         //       const totalSize = files.reduce((sum, file) => {
         //         if (file instanceof File) return sum + file.size;
         //         if (file.size) return sum + file.size;
         //         return sum;
         //       }, 0);
         //       return totalSize <= 5 * 1024 * 1024;
         //     }, {
         //       message: t("task.total_documents_size_exceeded", { size: "5MB" })
         //     }),
         // }).refine((data) => {
         //   if (data.startDate && data.endDate) {
         //     const startDate = new Date(data.startDate);
         //     const endDate = new Date(data.endDate);
         //     return endDate > startDate;
         //   }
         //   return true;
         // }, {
         //   message: t("task.end_date_must_be_after_start_date"),
         //   path: ["endDate"],

         taskDocument: z
            .array(
               z.any().refine(
                  (file) => {
                     if (!file) return true;

                     // If file has a size (newly uploaded), validate its size
                     if (typeof file.size !== "undefined" && file.size !== null) {
                        return file.size <= 5 * 1024 * 1024; // 5MB limit
                     }

                     // If file.size is undefined/null, assume it's an existing file — skip validation
                     return true;
                  },
                  {
                     message: t("task.document_size_exceeded", { size: "5MB" }),
                  }
               )
            )
            .max(5, { message: t("task.max_5_images") })
            .optional()
            .refine(
               (files) => {
                  if (!files) return true;

                  // Calculate total size **only for files that have a size defined**
                  const totalSize = files.reduce((sum, file) => {
                     if (typeof file.size !== "undefined" && file.size !== null) {
                        return sum + file.size;
                     }
                     return sum;
                  }, 0);

                  return totalSize <= 5 * 1024 * 1024; // Total size of all files
               },
               {
                  message: t("task.total_documents_size_exceeded", { size: "5MB" }),
               }
            ),
      })
      .refine(
         (data) => {
            if (data.type === 1 || data.type === 2) {
               return !!data.endDate && data.endDate.trim().length > 0;
            }
            return true;
         },
         {
            message: t("task.end_date_required"),
            path: ["endDate"],
         }
      )
      .refine(
         (data) => {
            if (!data.startDate?.trim() || !data.endDate?.trim()) return true;
            const start = new Date(data.startDate as string);
            const end = new Date(data.endDate as string);
            if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return true;
            start.setHours(0, 0, 0, 0);
            end.setHours(0, 0, 0, 0);

            if (data.type === TaskType.ONE_TIME) {
               return true; // ONE_TIME tasks automatically sync endDate to startDate on backend
            }

            if (data.type === TaskType.DAILY || data.type === TaskType.WEEKLY) {
               return end.getTime() > start.getTime();
            }
            return end.getTime() >= start.getTime();
         },
         {
            message: t("task.end_date_must_be_after_start_date"),
            path: ["endDate"],
         }
      )
      .refine(
         (data) => {
            if (data.userType === UserType.SITE_SUPERVISOR) {
               return !!data.siteSupervisorId && data.siteSupervisorId.trim().length > 0;
            }
            return true;
         },
         {
            message: t("task.site_required"),
            path: ["siteSupervisorId"],
         }
      )
      .refine(
         (data) => {
            if (data.userType === UserType.GUARD) {
               return !!data.guardId && data.guardId.trim().length > 0;
            }
            return true;
         },
         {
            message: t("task.guard_required"),
            path: ["guardId"],
         }
      )
      .refine(
         (data) => {
            // Employee and Site Supervisor: schedule required except ONE_TIME
            if (
               (data.userType === UserType.GUARD || data.userType === UserType.SITE_SUPERVISOR) &&
               data.type !== TaskType.ONE_TIME
            ) {
               return !!data.scheduleId && data.scheduleId.trim().length > 0;
            }
            return true;
         },
         {
            message: t("task.schedule_required"),
            path: ["scheduleId"],
         }
      )
      .refine(
         (data) => {
            if (data.type === TaskType.WEEKLY) {
               return !!data.daysOfWeek && data.daysOfWeek.length > 0;
            }
            return true;
         },
         {
            message: t("task.days_of_week_required"),
            path: ["daysOfWeek"],
         }
      );

export const roleValidationSchema = (t: any) =>
   z.object({
      roleName: z
         .string()
         .trim()
         .min(2, { message: t("role.name.min") })
         .max(100, { message: t("role.name.max") })
         .regex(/^[a-zA-Z0-9 ]+$/, {
            message: t("role.name.invalid_format"), // Only letters, numbers, and spaces allowed
         })
         .refine((value) => /[a-zA-Z]/.test(value), {
            message: t("role.name.must_include_letter"), // Must include at least one letter
         })
         .refine((value) => value.trim().length > 0, {
            message: t("role.name.required"),
         }),
      permissionIds: z
         .array(z.string())
         .min(1, { message: t("role.permissions.required") })
         .nonempty({ message: t("role.permissions.required") }),
   });

export const CreateTicketValidationSchema = (t: any, requireAssignTo = false) =>
   z.object({
      subject: z
         .string()
         .trim()
         .min(5, { message: t("ticket.subject_min") })
         .max(100, { message: t("ticket.subject_max") })
         .regex(/^[a-zA-Z0-9 ]+$/, {
            message: t("ticket.subject_invalid_format"),
         })
         .refine((value) => /[a-zA-Z]/.test(value), {
            message: t("ticket.subject_must_include_letter"),
         })
         .refine((value) => value.length > 0, {
            message: t("ticket.subject_required"),
         }),
      message: z
         .string()
         .trim()
         .min(5, { message: t("ticket.msg_min") })
         .max(500, { message: t("ticket.msg_max") })
         .refine((value) => value.length > 0, {
            message: t("ticket.msg_required"),
         }),
      assignToRoleId: requireAssignTo
         ? z.string().min(1, { message: t("ticket.assign_role_required") })
         : z.string().optional(),
   });

export const subadminAddValidationSchema = (t: any) =>
   z.object({
      name: z
         .string()
         .trim()
         .min(2, { message: t("subadmin.name_min") })
         .max(50, { message: t("subadmin.name_max") })
         .refine((val) => /[a-zA-Z]/.test(val), {
            message: t("subadmin.name_must_include_letter"), // Must include at least one letter
         })
         .refine((val) => val !== "", {
            message: t("subadmin.name_required"),
         }),
      email: z
         .string()
         .trim()
         .email({ message: t("account.email_invalid") })
         .min(1, { message: t("account.email_required") }),
      mobile: z
         .string()
         .trim()
         .min(8, { message: t("account.mobile_min") })
         .max(16, { message: t("account.mobile_max") })
         .refine((val) => val !== "", {
            message: t("account.mobile_required"),
         }),
      password: z
         .string()
         .trim()
         .min(6, { message: t("change_password.new_min") })
         .max(20, { message: t("change_password.new_max") })
         .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/, {
            message: t("change_password.password_format"),
         })
         .refine((val) => val !== "", {
            message: t("auth.password_required"),
         }),
      roleId: z.string().nonempty({ message: t("subadmin.role_required") }),
   });

export const subadminEditValidationSchema = (t: any) =>
   z.object({
      name: z
         .string()
         .trim()
         .min(2, { message: t("subadmin.name_min") })
         .max(50, { message: t("subadmin.name_max") })
         .refine((val) => /[a-zA-Z]/.test(val), {
            message: t("subadmin.name_must_include_letter"), // Must include at least one letter
         })
         .refine((val) => val !== "", {
            message: t("subadmin.name_required"),
         }),
      email: z
         .string()
         .trim()
         .email({ message: t("account.email_invalid") })
         .min(1, { message: t("account.email_required") }),
      mobile: z
         .string()
         .trim()
         .min(8, { message: t("account.mobile_min") })
         .max(16, { message: t("account.mobile_max") })
         .refine((val) => val !== "", {
            message: t("account.mobile_required"),
         }),
      roleId: z.string().nonempty({ message: t("subadmin.role_required") }),
   });

export const ComplainValidationSchema = (t: any) =>
   z.object({
      subject: z
         .string()
         .trim()
         .min(5, { message: t("ticket.subject_min") })
         .max(100, { message: t("ticket.subject_max") })
         .regex(/^[a-zA-Z0-9 ]+$/, {
            message: t("ticket.subject_invalid_format"),
         })
         .refine((value) => /[a-zA-Z]/.test(value), {
            message: t("ticket.subject_must_include_letter"),
         })
         .refine((value) => value.length > 0, {
            message: t("ticket.subject_required"),
         }),
      description: z
         .string()
         .trim()
         .min(5, { message: t("complain.description_min") })
         .max(500, { message: t("complain.description_max") })
         .refine((value) => value.trim().length > 0, {
            message: t("complain.description_required"),
         }),
      assignToRoleId: z.string().optional(),
      priority: z.preprocess(
         (val) => (val === undefined || val === null || val === "" ? 2 : Number(val)),
         z
            .number({ invalid_type_error: t("complain.priority_invalid") })
            .refine((val) => [1, 2, 3, 4].includes(val), {
               message: t("complain.priority_invalid") || "Invalid priority value.",
            })
      ),
   });

export const packageValidationSchema = (t: any) => {
   return z.object({
      title: z.preprocess(
         (val) => (val === "" ? undefined : val),
         z
            .string({
               required_error: t("package.title_required"),
            })
            // title: z
            //   .string({
            //     required_error: t("package.title_required"),
            //   })
            .trim()
            .min(2, { message: t("package.title_min") }) // min length = 1
            .max(55, { message: t("package.title_max") }) // max length = 2
      ),

      amount: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("package.amount_required"),
               }),
            z.number({
               invalid_type_error: t("package.amount_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val), {
            message: t("package.amount_must_be_number"),
         }),

      guardLimit: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("package.guard_limit_required"),
               }),
            z.number({
               invalid_type_error: t("package.guard_limit_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val), {
            message: t("package.guard_limit_must_be_number"),
         }),

      siteLimit: z
         .union([
            z
               .string()
               .trim()
               .refine((val) => val !== "", {
                  message: t("package.site_limit_required"),
               }),
            z.number({
               invalid_type_error: t("package.site_limit_must_be_number"),
            }),
         ])
         .transform((val) => Number(val))
         .refine((val) => !isNaN(val), {
            message: t("package.site_limit_must_be_number"),
         }),

      interval: z
         .union([z.string(), z.number()])
         .transform((val) => (val === "" ? undefined : Number(val)))
         .optional()
         .refine((val) => val === undefined || !isNaN(val), {
            message: t("package.interval_must_be_number"),
         }),
   });
};

export const ComplainReplyValidationSchema = (t: any) =>
   z.object({
      status: z
         .string()
         .trim()
         .min(1, { message: t("complain.status_required") }),
      reply: z
         .string()
         .trim()
         .max(500, { message: t("complain.reply_max") })
         .refine((val) => val === "" || val.length >= 5, {
            message: t("complain.reply_min"),
         })
         .optional(),
   });

export const IncidentReportResponseValidationSchema = (t: any) =>
   z.object({
      action: z
         .string()
         .trim()
         .min(1, { message: t("incident_report.action_required") }),
      response: z
         .string()
         .trim()
         .max(1000, { message: t("incident_report.response_max") })
         .refine((val) => val !== "", { message: t("incident_report.response_required") })
         .refine((val) => val === "" || val.length >= 5, { message: t("incident_report.response_min") }),
   });

export const IncidentReportValidationSchema = (t: any, timezone?: string) =>
   z
      .object({
         guardId: z.string().trim().optional(),
         incidentDate: z.string().trim().min(1, { message: t("incident_report.date_time_required") }),
         incidentTime: z.string().trim().min(1, { message: t("incident_report.date_time_required") }),
         incidentTypeId: z
            .string()
            .trim()
            .refine((val) => val !== "", { message: t("incident_report.type_required") }),
         subject: z
            .string()
            .trim()
            .max(200, { message: t("incident_report.subject_max") })
            .refine((val) => val !== "", { message: t("incident_report.subject_required") })
            .refine((val) => val === "" || val.length >= 2, { message: t("incident_report.subject_min") }),
         description: z
            .string()
            .trim()
            .max(2000, { message: t("incident_report.description_max") })
            .refine((val) => val !== "", { message: t("incident_report.description_required") })
            .refine((val) => val === "" || val.length >= 5, { message: t("incident_report.description_min") }),
         address: z.string().trim().optional(),
         latitude: z.string().optional(),
         longitude: z.string().optional(),
      })
      .superRefine((data, ctx) => {
         const latStr = (data.latitude ?? "").trim();
         const lngStr = (data.longitude ?? "").trim();
         const hasLat = latStr !== "";
         const hasLng = lngStr !== "";
         if (hasLat !== hasLng) {
            const message = t("site.latitude_longitude_both");
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message,
               path: ["latitude"],
            });
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message,
               path: ["longitude"],
            });
            return;
         }
         if (hasLat && hasLng) {
            const lat = Number(latStr.replace(",", "."));
            const lng = Number(lngStr.replace(",", "."));
            if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("site.latitude_invalid"),
                  path: ["latitude"],
               });
            }
            if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
               ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: t("site.longitude_invalid"),
                  path: ["longitude"],
               });
            }
         }

         const zone = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
         const selected = moment.tz(
            `${data.incidentDate} ${data.incidentTime}`,
            "YYYY-MM-DD HH:mm",
            true,
            zone
         );
         if (!selected.isValid()) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("incident_report.date_time_invalid"),
               path: ["incidentDate"],
            });
            return;
         }
         if (selected.isAfter(moment.tz(zone))) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("incident_report.date_time_future"),
               path: ["incidentTime"],
            });
         }
      });

export const backDetailsUpdateValidationSchema = (t: any) =>
   z.object({
      guards: z
         .array(
            z.object({
               accountHolderName: z
                  .string()
                  .trim()
                  .min(2, { message: t("bank_details.accountHolderName_min") })
                  .max(55, { message: t("bank_details.accountHolderName_max") })
                  .refine((val) => val !== "", {
                     message: t("bank_details.accountHolderName_required"),
                  }),

               accountNumber: z
                  .string()
                  .trim()
                  .min(16, { message: t("bank_details.accountNumber_min") })
                  .max(30, { message: t("bank_details.accountNumber_max") })
                  .regex(/^[0-9]+$/, {
                     message: t("payroll.account_number_numeric"),
                  })
                  .refine((val) => val !== "", {
                     message: t("bank_details.accountNumber_required"),
                  }),

               bankName: z
                  .string()
                  .trim()
                  .min(2, { message: t("bank_details.bankName_min") })
                  .max(55, { message: t("bank_details.bankName_max") })
                  .refine((val) => val !== "", {
                     message: t("bank_details.bankName_required"),
                  }),

               swiftCode: z
                  .string()
                  .trim()
                  .min(8, { message: t("bank_details.swiftCode_min") })
                  .max(16, { message: t("bank_details.swiftCode_max") })
                  .refine((val) => val !== "", {
                     message: t("bank_details.swiftCode_required"),
                  }),
            })
         )
         .nonempty({ message: t("bank_details.guards_must_be_array") }),
   });

export const buckLeaveUpdateValidationSchema = (t: any) =>
   z.object({
      leaves: z
         .array(
            z.object({
               rejectionReason: z
                  .string()
                  .trim()
                  .min(5, { message: t("leave.rejectionReason_min") })
                  .max(100, { message: t("leave.rejectionReason_maxs") })
                  .refine((val) => val !== "", {
                     message: t("leave.rejectionReason_required"),
                  }),
            })
         )
         .nonempty({ message: t("leave.leaves_must_be_array") }),
   });

export const adminSettingValidationSchema = (t: any) =>
   z.object({
      // Hidden in UI for now — optional so save still works without editing these fields
      earlyCheckInTime: z
         .union([
            z.literal(""),
            z
               .number({
                  invalid_type_error: t("common_setting.earlyCheckInTime_required"),
               })
               .min(5, { message: t("common_setting.time_min") })
               .max(120, { message: t("common_setting.time_max") }),
         ])
         .optional(),
      // Hidden in UI for now — optional so save still works without editing these fields
      autoCheckoutAfterShiftMinutes: z
         .union([
            z.literal(""),
            z
               .number({
                  invalid_type_error: t("common_setting.autoCheckoutAfterShift_required"),
               })
               .min(5, { message: t("common_setting.time_min") })
               .max(480, { message: t("common_setting.auto_checkout_time_max") }),
         ])
         .optional(),
      profileUpdateThreshold: z
         .number({
            invalid_type_error: t("common_setting.profileUpdateThreshold_required"),
         })
         .min(30, { message: t("common_setting.profileUpdateThreshold_min") })
         .max(10080, { message: t("common_setting.profileUpdateThreshold_max") }),
      accountDeleteThreshold: z
         .number({
            invalid_type_error: t("common_setting.accountDeleteThreshold_required"),
         })
         .min(30, { message: t("common_setting.accountDeleteThreshold_min") })
         .max(10080, { message: t("common_setting.accountDeleteThreshold_max") }),
      leaveEscalationThreshold: z
         .number({
            invalid_type_error: t("common_setting.leaveEscalationThreshold_required"),
         })
         .min(30, { message: t("common_setting.leaveEscalationThreshold_min") })
         .max(10080, { message: t("common_setting.leaveEscalationThreshold_max") }),
      attendanceApprovalEscalationThreshold: z
         .number({
            invalid_type_error: t("common_setting.attendanceApprovalEscalationThreshold_required"),
         })
         .min(30, { message: t("common_setting.attendanceApprovalEscalationThreshold_min") })
         .max(10080, { message: t("common_setting.attendanceApprovalEscalationThreshold_max") }),
      supportTicketReminderInterval: z
         .number({
            invalid_type_error: t("common_setting.supportTicketReminderInterval_required"),
         })
         .min(5, { message: t("common_setting.supportTicketReminderInterval_min") })
         .max(10080, { message: t("common_setting.supportTicketReminderInterval_max") }),
      supportTicketEscalationInterval: z
         .number({
            invalid_type_error: t("common_setting.supportTicketEscalationInterval_required"),
         })
         .min(5, { message: t("common_setting.supportTicketEscalationInterval_min") })
         .max(10080, { message: t("common_setting.supportTicketEscalationInterval_max") }),
      complaintReminderMinutes: z
         .number({
            invalid_type_error: t("common_setting.complaintReminderMinutes_required"),
         })
         .min(5, { message: t("common_setting.complaintReminderMinutes_min") })
         .max(10080, { message: t("common_setting.complaintReminderMinutes_max") }),
      complaintEscalationMinutes: z
         .number({
            invalid_type_error: t("common_setting.complaintEscalationMinutes_required"),
         })
         .min(5, { message: t("common_setting.complaintEscalationMinutes_min") })
         .max(10080, { message: t("common_setting.complaintEscalationMinutes_max") }),
      leavePendingReminderIntervalMinutes: z
         .number({
            invalid_type_error: t("leaveSettings.reminderIntervalInvalid"),
         })
         .int()
         .min(1, { message: t("leaveSettings.reminderIntervalInvalid") })
         .max(10080, { message: t("common_setting.profileUpdateThreshold_max") }),
      guardOneTimeTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      guardDailyTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      guardWeeklyTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      siteOneTimeTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      siteDailyTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      siteWeeklyTaskReminderMinutes: z
         .union([
            z.literal(""),
            z
               .number({ invalid_type_error: t("common_setting.task_reminder_interval_required") })
               .min(30, { message: t("common_setting.task_reminder_interval_min") })
               .max(1440, { message: t("common_setting.task_reminder_interval_max") }),
         ])
         .optional(),
      incidentReminderMinutes: z
         .number({
            invalid_type_error: t("common_setting.incidentReportReminderMinutes_required"),
         })
         .min(15, { message: t("common_setting.incidentReportReminderMinutes_min") })
         .max(10080, { message: t("common_setting.incidentReportReminderMinutes_max") }),
      incidentAutoUnassignMinutes: z
         .number({
            invalid_type_error: t("common_setting.incidentReportEscalationMinutes_required"),
         })
         .min(60, { message: t("common_setting.incidentReportEscalationMinutes_min") })
         .max(10080, { message: t("common_setting.incidentReportEscalationMinutes_max") }),
      guardAssetReturnEnabled: z.boolean().optional(),
      guardLeavePolicyVisible: z.boolean().optional(),
   }).refine(
      (data) => data.supportTicketReminderInterval < data.supportTicketEscalationInterval,
      {
         message: t("common_setting.supportTicketReminderLessThanEscalation"),
         path: ["supportTicketReminderInterval"],
      }
   ).refine(
      (data) => data.complaintReminderMinutes < data.complaintEscalationMinutes,
      {
         message: t("common_setting.complaintReminderLessThanEscalation"),
         path: ["complaintReminderMinutes"],
      }
   ).refine(
      (data) => data.incidentReminderMinutes < data.incidentAutoUnassignMinutes,
      {
         message: t("common_setting.incidentReminderLessThanEscalation"),
         path: ["incidentReminderMinutes"],
      }
   );

export const adminCommonSettingValidationSchema = (t: any) =>
   z
      .object({
         supportTicketReminderInterval: z
            .number({
               invalid_type_error: t("admin_support_setting.reminder_required"),
            })
            .min(5, { message: t("admin_support_setting.interval_min") })
            .max(10080, { message: t("admin_support_setting.interval_max") }),
         supportTicketEscalationInterval: z
            .number({
               invalid_type_error: t("admin_support_setting.escalation_required"),
            })
            .min(5, { message: t("admin_support_setting.interval_min") })
            .max(10080, { message: t("admin_support_setting.interval_max") }),
      })
      .refine(
         (data) => data.supportTicketReminderInterval < data.supportTicketEscalationInterval,
         {
            message: t("admin_support_setting.reminder_less_than_escalation"),
            path: ["supportTicketReminderInterval"],
      }
   );

export const profileUpdateRequestValidationSchema = (t: any) =>
   z.object({
      action: z.number(),
      rejectionReason: z.string().trim().optional(),
   }).superRefine((data, ctx) => {
      if (data.action === 2) {
         const reason = data.rejectionReason?.trim();
         if (!reason) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("profile_request.rejection_reason_required"),
               path: ["rejectionReason"],
            });
         } else if (reason.length < 10) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("profile_request.rejectionReason_too_short"),
               path: ["rejectionReason"],
            });
         } else if (reason.length > 250) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               message: t("profile_request.rejectionReason_too_long"),
               path: ["rejectionReason"],
            });
         }
      }
   });

export const EmployeeNoteValidationSchema = (t: any) =>
   z.object({
      title: z
         .string()
         .trim()
         .max(200, { message: t("notes.title_max") })
         .refine((val) => val !== "", { message: t("notes.title_required") })
         .refine((val) => val === "" || val.length >= 2, { message: t("notes.title_min") }),
      description: z
         .string()
         .trim()
         .max(2000, { message: t("notes.description_max") })
         .refine((val) => val !== "", { message: t("notes.description_required") })
         .refine((val) => val === "" || val.length >= 5, { message: t("notes.description_min") }),
      targetType: z.enum(["company", "site", "guard"], {
         required_error: t("notes.source_type_required") || "Source is required",
      }),
      siteId: z.string().optional(),
      guardId: z.string().optional(),
      roleId: z.string().optional(),
   }).superRefine((data, ctx) => {
      if (data.targetType === "company" && !data.roleId) {
         ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["roleId"], message: t("notes.role_required") || "Role is required for Company" });
      }
   });

// Simplified schema for NoteFormModal (Add/Edit Admin Note, Site Note, Company Note)
// Only validates title and description — no targetType required
export const NoteFormModalValidationSchema = (t: any) =>
   z.object({
      title: z
         .string()
         .trim()
         .max(200, { message: t("notes.title_max") })
         .refine((val) => val !== "", { message: t("notes.title_required") })
         .refine((val) => val === "" || val.length >= 2, { message: t("notes.title_min") }),
      description: z
         .string()
         .trim()
         .max(2000, { message: t("notes.description_max") })
         .refine((val) => val !== "", { message: t("notes.description_required") })
         .refine((val) => val === "" || val.length >= 5, { message: t("notes.description_min") }),
      document: z.array(z.any()).optional(),
   });

export const employeeActivationRejectValidationSchema = (t: any) =>
   z.object({
      rejectReason: z
         .string()
         .trim()
         .min(1, { message: t("employee_activation_request.reject_reason_required") })
         .min(3, { message: t("employee_activation_request.reject_reason_min") })
         .max(500, { message: t("employee_activation_request.reject_reason_max") }),
   });
export const newsValidationSchema = (t: any, options?: { isAdmin?: boolean }) => {
   // Strip HTML tags to get plain text length for ReactQuill content
   const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

   const requiredLangSchema = (
      minLength: number,
      maxLength: number,
      requiredMessage: string,
      minMessage: string,
      maxMessage: string,
   ) =>
      z.string()
         .refine((val) => stripHtml(val).length > 0, { message: requiredMessage })
         .refine((val) => stripHtml(val).length === 0 || stripHtml(val).length >= minLength, { message: minMessage })
         .refine((val) => stripHtml(val).length <= maxLength, { message: maxMessage });

   const optionalLangSchema = (
      minLength: number,
      maxLength: number,
      minMessage: string,
      maxMessage: string,
   ) =>
      z.string()
         .refine((val) => stripHtml(val).length === 0 || stripHtml(val).length >= minLength, { message: minMessage })
         .refine((val) => stripHtml(val).length <= maxLength, { message: maxMessage });

   return z.object({
      title: z.object({
         en: requiredLangSchema(5, 100, t("news.title_required_en") || "Title (English) is required", t("news.title_min_en") || "Title (English) must be at least 5 characters", t("news.title_max_en") || "Title (English) must be at most 100 characters long"),
         hi: requiredLangSchema(5, 100, t("news.title_required_hi") || "Title (Hindi) is required", t("news.title_min_hi") || "Title (Hindi) must be at least 5 characters", t("news.title_max_hi") || "Title (Hindi) must be at most 100 characters long"),
         ar: requiredLangSchema(5, 100, t("news.title_required_ar") || "Title (Arabic) is required", t("news.title_min_ar") || "Title (Arabic) must be at least 5 characters", t("news.title_max_ar") || "Title (Arabic) must be at most 100 characters long"),
         ur: requiredLangSchema(5, 100, t("news.title_required_ur") || "Title (Urdu) is required", t("news.title_min_ur") || "Title (Urdu) must be at least 5 characters", t("news.title_max_ur") || "Title (Urdu) must be at most 100 characters long"),
      }),
      description: z.object({
         en: requiredLangSchema(15, 1000, t("news.description_required_en") || "Description (English) is required", t("news.description_min_en") || "Description (English) must be at least 15 characters", t("news.description_max_en") || "Description (English) must be at most 1000 characters long"),
         hi: requiredLangSchema(15, 1000, t("news.description_required_hi") || "Description (Hindi) is required", t("news.description_min_hi") || "Description (Hindi) must be at least 15 characters", t("news.description_max_hi") || "Description (Hindi) must be at most 1000 characters long"),
         ar: requiredLangSchema(15, 1000, t("news.description_required_ar") || "Description (Arabic) is required", t("news.description_min_ar") || "Description (Arabic) must be at least 15 characters", t("news.description_max_ar") || "Description (Arabic) must be at most 1000 characters long"),
         ur: requiredLangSchema(15, 1000, t("news.description_required_ur") || "Description (Urdu) is required", t("news.description_min_ur") || "Description (Urdu) must be at least 15 characters", t("news.description_max_ur") || "Description (Urdu) must be at most 1000 characters long"),
      }),
      targetType: z.string().refine(
         (val) => ["company", "site", "site_management", "site_supervisor", "guard"].includes(val),
         {
            message: t("news.source_type_required") || "Visible To is required",
         }
      ),
      siteId: z.string().optional(),
      guardId: z.string().optional(),
      roleIds: z.array(z.string()).optional(),
      targetOwner: z.boolean().optional(),
   }).superRefine((data, ctx) => {
      if (data.targetType !== "company") return;

      const isAdmin = options?.isAdmin ?? true;
      const hasOwner = data.targetOwner === true;
      const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

      if (isAdmin) {
         if (!hasOwner && !hasRoles) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               path: ["targetOwner"],
               message: t("news.company_target_required") || "Please select \"Send to Company Owner\" and/or at least one Company Role",
            });
         }
         return;
      }

      if (!hasRoles) {
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["roleIds"],
            message: t("news.role_required") || "Role is required for Company",
         });
      }
   });
};

export const announcementValidationSchema = (t: any, options?: { isAdmin?: boolean }) => {
   // Strip HTML tags to get plain text length for ReactQuill content
   const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

   const requiredLangSchema = (
      minLength: number,
      maxLength: number,
      requiredMessage: string,
      minMessage: string,
      maxMessage: string,
   ) =>
      z.string()
         .refine((val) => stripHtml(val).length > 0, { message: requiredMessage })
         .refine((val) => stripHtml(val).length === 0 || stripHtml(val).length >= minLength, { message: minMessage })
         .refine((val) => stripHtml(val).length <= maxLength, { message: maxMessage });

   const optionalLangSchema = (
      minLength: number,
      maxLength: number,
      minMessage: string,
      maxMessage: string,
   ) =>
      z.string()
         .refine((val) => stripHtml(val).length === 0 || stripHtml(val).length >= minLength, { message: minMessage })
         .refine((val) => stripHtml(val).length <= maxLength, { message: maxMessage });

   return z.object({
      title: z.object({
         en: requiredLangSchema(5, 100, t("announcement.title_required_en") || "Title (English) is required", t("announcement.title_min_en") || "Title (English) must be at least 5 characters", t("announcement.title_max_en") || "Title (English) must be at most 100 characters long"),
         hi: requiredLangSchema(5, 100, t("announcement.title_required_hi") || "Title (Hindi) is required", t("announcement.title_min_hi") || "Title (Hindi) must be at least 5 characters", t("announcement.title_max_hi") || "Title (Hindi) must be at most 100 characters long"),
         ar: requiredLangSchema(5, 100, t("announcement.title_required_ar") || "Title (Arabic) is required", t("announcement.title_min_ar") || "Title (Arabic) must be at least 5 characters", t("announcement.title_max_ar") || "Title (Arabic) must be at most 100 characters long"),
         ur: requiredLangSchema(5, 100, t("announcement.title_required_ur") || "Title (Urdu) is required", t("announcement.title_min_ur") || "Title (Urdu) must be at least 5 characters", t("announcement.title_max_ur") || "Title (Urdu) must be at most 100 characters long"),
      }),
      description: z.object({
         en: requiredLangSchema(15, 1000, t("announcement.description_required_en") || "Description (English) is required", t("announcement.description_min_en") || "Description (English) must be at least 15 characters", t("announcement.description_max_en") || "Description (English) must be at most 1000 characters long"),
         hi: requiredLangSchema(15, 1000, t("announcement.description_required_hi") || "Description (Hindi) is required", t("announcement.description_min_hi") || "Description (Hindi) must be at least 15 characters", t("announcement.description_max_hi") || "Description (Hindi) must be at most 1000 characters long"),
         ar: requiredLangSchema(15, 1000, t("announcement.description_required_ar") || "Description (Arabic) is required", t("announcement.description_min_ar") || "Description (Arabic) must be at least 15 characters", t("announcement.description_max_ar") || "Description (Arabic) must be at most 1000 characters long"),
         ur: requiredLangSchema(15, 1000, t("announcement.description_required_ur") || "Description (Urdu) is required", t("announcement.description_min_ur") || "Description (Urdu) must be at least 15 characters", t("announcement.description_max_ur") || "Description (Urdu) must be at most 1000 characters long"),
      }),
      targetType: z.string().refine(
         (val) => ["company", "site", "site_management", "site_supervisor", "guard"].includes(val),
         {
            message: t("announcement.source_type_required") || "Visible To is required",
         }
      ),
      siteId: z.string().optional(),
      guardId: z.string().optional(),
      roleIds: z.array(z.string()).optional(),
      targetOwner: z.boolean().optional(),
   }).superRefine((data, ctx) => {
      if (data.targetType !== "company") return;

      const isAdmin = options?.isAdmin ?? true;
      const hasOwner = data.targetOwner === true;
      const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

      if (isAdmin) {
         if (!hasOwner && !hasRoles) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               path: ["targetOwner"],
               message: t("announcement.company_target_required") || "Select Company Owner and/or at least one Company Role",
            });
         }
         return;
      }

      if (!hasRoles) {
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["roleIds"],
            message: t("announcement.role_required") || "Role is required for Company",
         });
      }
   });
};

export const policyValidationSchema = (t: any, options?: { isAdmin?: boolean }) => {
   // Strip HTML tags to get plain text length for ReactQuill content
   const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

   const requiredLangSchema = (
      minLength: number,
      maxLength: number,
      requiredMessage: string,
      minMessage: string,
      maxMessage: string,
   ) =>
      z.string()
         .refine((val) => stripHtml(val).length > 0, { message: requiredMessage })
         .refine((val) => stripHtml(val).length === 0 || stripHtml(val).length >= minLength, { message: minMessage })
         .refine((val) => stripHtml(val).length <= maxLength, { message: maxMessage });

   return z.object({
      title: z.object({
         en: requiredLangSchema(5, 100, t("policy.title_required_en") || "Title (English) is required", t("policy.title_min_en") || "Title (English) must be at least 5 characters", t("policy.title_max_en") || "Title (English) must be at most 100 characters long"),
         hi: requiredLangSchema(5, 100, t("policy.title_required_hi") || "Title (Hindi) is required", t("policy.title_min_hi") || "Title (Hindi) must be at least 5 characters", t("policy.title_max_hi") || "Title (Hindi) must be at most 100 characters long"),
         ar: requiredLangSchema(5, 100, t("policy.title_required_ar") || "Title (Arabic) is required", t("policy.title_min_ar") || "Title (Arabic) must be at least 5 characters", t("policy.title_max_ar") || "Title (Arabic) must be at most 100 characters long"),
         ur: requiredLangSchema(5, 100, t("policy.title_required_ur") || "Title (Urdu) is required", t("policy.title_min_ur") || "Title (Urdu) must be at least 5 characters", t("policy.title_max_ur") || "Title (Urdu) must be at most 100 characters long"),
      }),
      description: z.object({
         en: requiredLangSchema(15, 1000, t("policy.description_required_en") || "Description (English) is required", t("policy.description_min_en") || "Description (English) must be at least 15 characters", t("policy.description_max_en") || "Description (English) must be at most 1000 characters long"),
         hi: requiredLangSchema(15, 1000, t("policy.description_required_hi") || "Description (Hindi) is required", t("policy.description_min_hi") || "Description (Hindi) must be at least 15 characters", t("policy.description_max_hi") || "Description (Hindi) must be at most 1000 characters long"),
         ar: requiredLangSchema(15, 1000, t("policy.description_required_ar") || "Description (Arabic) is required", t("policy.description_min_ar") || "Description (Arabic) must be at least 15 characters", t("policy.description_max_ar") || "Description (Arabic) must be at most 1000 characters long"),
         ur: requiredLangSchema(15, 1000, t("policy.description_required_ur") || "Description (Urdu) is required", t("policy.description_min_ur") || "Description (Urdu) must be at least 15 characters", t("policy.description_max_ur") || "Description (Urdu) must be at most 1000 characters long"),
      }),
      targetType: z.string().refine(
         (val) => ["company", "site", "site_management", "site_supervisor", "guard"].includes(val),
         {
            message: t("policy.source_type_required") || "Visible To is required",
         }
      ),
      policyTemplate: z.string().optional(),
      siteId: z.string().optional(),
      guardId: z.string().optional(),
      roleIds: z.array(z.string()).optional(),
      targetOwner: z.boolean().optional(),
   }).superRefine((data, ctx) => {
      if (data.targetType !== "company") return;

      const isAdmin = options?.isAdmin ?? true;
      const hasOwner = data.targetOwner === true;
      const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

      if (isAdmin) {
         if (!hasOwner && !hasRoles) {
            ctx.addIssue({
               code: z.ZodIssueCode.custom,
               path: ["targetOwner"],
               message: t("policy.company_target_required") || "Please select \"Send to Company Owner\" and/or at least one Company Role",
            });
         }
         return;
      }

      if (!hasRoles) {
         ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["roleIds"],
            message: t("policy.role_required") || "Role is required for Company",
         });
      }
   });
};

export const createPenaltyValidationSchema = (
   t: any,
   companyTimezone?: string,
   maxPenaltyAmount?: number | null,
   options?: { requireComments?: boolean; skipDateValidation?: boolean }
) => {
   const requireComments = options?.requireComments === true;
   const skipDateValidation = options?.skipDateValidation === true;

   return z
      .object({
      guardId: z
         .string()
         .min(1, { message: t("penalty.guard_required") || "Employee is required" }),
         penaltyOptionId: z
         .string()
            .min(1, { message: t("penalty.penalty_option_required") || "Penalty option is required" }),
         comments: z.string().optional().nullable(),
         sitePenaltyAmount: z.preprocess(
            (val) => {
               if (val === "" || val === null || val === undefined) return undefined;
               return val;
            },
            z.coerce
               .number({
                  invalid_type_error: t("penalty.amount_required"),
                  required_error: t("penalty.amount_required"),
               })
               .gt(0, { message: t("penalty.amount_positive") })
               .superRefine((value, ctx) => {
                  if (maxPenaltyAmount != null && maxPenaltyAmount > 0 && value > maxPenaltyAmount) {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message:
                           t("penalty.amount_exceeds_monthly_salary", {
                              max: Number(maxPenaltyAmount).toFixed(2),
                           }) ||
                           t("penalty.amount_max") ||
                           "Penalty amount cannot exceed employee monthly salary.",
                     });
                  }
               })
         ),
      date: z
         .string()
         .optional()
         .nullable()
         .refine((val) => {
               // Incomplete-task penalties hide the date field and do not send it.
               if (skipDateValidation || !val) return true;
               const tz =
                  companyTimezone && String(companyTimezone).trim()
                     ? String(companyTimezone).trim()
                     : undefined;
               const selectedYmd = /^\d{4}-\d{2}-\d{2}$/.test(val)
                  ? val
                  : formatDateInTimezone(val, tz, "YYYY-MM-DD");
               const zone = tz && moment.tz.zone(tz) ? tz : moment.tz.guess();
               const todayYmd = getTimezoneTodayYmd(zone);
               const minYmd = moment.tz(zone).subtract(1, "month").startOf("month").format("YYYY-MM-DD");
               if (!selectedYmd || selectedYmd === "-" || !todayYmd) {
                  return true;
               }
               return selectedYmd >= minYmd && selectedYmd <= todayYmd;
            }, {
               message:
                  t("penalty.date_out_of_allowed_range") ||
                  "Penalty date must be within the current or previous month.",
            }),
      })
      .superRefine((data, ctx) => {
         if (requireComments) {
            const comments = String(data.comments || "").trim();
            if (comments.length < 5) {
               ctx.addIssue({
                  path: ["comments"],
                  code: z.ZodIssueCode.custom,
                  message: t("penalty.comments_min_length") || "Comments must be at least 5 characters.",
               });
            }
         }
         if (data.sitePenaltyAmount == null || Number.isNaN(Number(data.sitePenaltyAmount))) {
            ctx.addIssue({
               path: ["sitePenaltyAmount"],
               code: z.ZodIssueCode.custom,
               message: t("penalty.amount_required") || "Penalty amount is required.",
            });
         }
      });
};

export const rejectPenaltyValidationSchema = (t: any) =>
   z.object({
      rejectReason: z
         .string()
         .trim()
         .min(1, { message: t("penalty.reject_reason_required") }),
   });

const assetNamePattern = new RegExp("^[\\p{L}\\p{N} ._\\-]+$", "u");
const assetSerialPattern = new RegExp("^[\\p{L}\\p{N}._\\-/]+$", "u");
const ASSET_NAME_MAX = 50;
const ASSET_SERIAL_MAX = 50;
const ASSET_DESCRIPTION_MAX = 255;

export const createAssetValidationSchema = (t: any) =>
   z.object({
      name: z
         .string({ required_error: t("asset.name_required") })
         .trim()
         .min(1, { message: t("asset.name_required") })
         .min(2, { message: t("asset.name_min") })
         .max(ASSET_NAME_MAX, { message: t("asset.name_max") })
         .refine((value) => assetNamePattern.test(value), { message: t("asset.name_format") }),
      serialNumber: z
         .string({ required_error: t("asset.serial_required") })
         .trim()
         .min(1, { message: t("asset.serial_required") })
         .min(2, { message: t("asset.serial_min") })
         .max(ASSET_SERIAL_MAX, { message: t("asset.serial_max") })
         .refine((value) => assetSerialPattern.test(value), { message: t("asset.serial_format") }),
      category: z.string().min(1, { message: t("asset.category_required") }),
      condition: z.number({ invalid_type_error: t("asset.condition_required") }),
      description: z
         .string()
         .trim()
         .max(ASSET_DESCRIPTION_MAX, { message: t("asset.description_max") })
         .optional()
         .nullable(),
   });

const assetCategoryNamePattern = assetNamePattern;

export const assetCategoryValidationSchema = (t: any) =>
   z.object({
      title: z
         .string({ required_error: t("asset_category.name_required") })
         .trim()
         .min(2, { message: t("asset_category.name_min") })
         .max(50, { message: t("asset_category.name_max") })
         .refine((value) => assetCategoryNamePattern.test(value), {
            message: t("asset_category.name_format"),
         }),
   });

const deliveryTypeNamePattern = new RegExp("^(?=.*\\p{L})[\\p{L}\\p{N}][\\p{L}\\p{N} ._-]*$", "u");

export const deliveryTypeValidationSchema = (t: any) => {
   const namePattern = (message: string) =>
      z
         .string({ required_error: message })
         .trim()
         .min(2, { message: t("delivery.type_name_min") })
         .max(50, { message: t("delivery.type_name_max") })
         .refine((value) => deliveryTypeNamePattern.test(value), {
            message: t("delivery.type_name_format"),
         });

   return z.object({
      title: z.object({
         en: namePattern(t("delivery.type_name_required_en")),
         hi: namePattern(t("delivery.type_name_required_hi")),
         ar: namePattern(t("delivery.type_name_required_ar")),
         ur: namePattern(t("delivery.type_name_required_ur")),
      }),
   });
};

export const incidentTypeValidationSchema = (t: any) => {
   const namePattern = (message: string) =>
      z
         .string({ required_error: message })
         .trim()
         .min(2, { message: t("incident_type.name_min") })
         .max(50, { message: t("incident_type.name_max") })
         .refine((value) => assetCategoryNamePattern.test(value), {
            message: t("incident_type.name_format"),
         });

   return z.object({
      title: z.object({
         en: namePattern(t("incident_type.name_required_en") || "Name (English) is required"),
         hi: namePattern(t("incident_type.name_required_hi") || "Name (Hindi) is required"),
         ar: namePattern(t("incident_type.name_required_ar") || "Name (Arabic) is required"),
         ur: namePattern(t("incident_type.name_required_ur") || "Name (Urdu) is required"),
      }),
   });
};

export const penaltyOptionValidationSchema = (t: any) => {
   const penaltyNamePattern = new RegExp("^[\\p{L}\\p{N} .'’,\\-_]+$", "u");
   const namePattern = (message: string) =>
      z
         .string({ required_error: message })
         .trim()
         .min(2, { message: t("penalty_option.name_min") })
         .max(150, { message: t("penalty_option.name_max") })
         .refine((value) => penaltyNamePattern.test(value), {
            message: t("penalty_option.name_format"),
         });

   return z.object({
      title: z.object({
         en: namePattern(t("penalty_option.name_required_en") || "Name (English) is required"),
         hi: namePattern(t("penalty_option.name_required_hi") || "Name (Hindi) is required"),
         ar: namePattern(t("penalty_option.name_required_ar") || "Name (Arabic) is required"),
         ur: namePattern(t("penalty_option.name_required_ur") || "Name (Urdu) is required"),
      }),
      amount: z.preprocess(
         (val) => {
            if (val === "" || val === null || val === undefined) return null;
            return val;
         },
         z
            .union([
               z.null(),
               z.coerce
                  .number({
                     invalid_type_error: t("penalty_option.amount_invalid"),
                  })
                  .positive({ message: t("penalty_option.amount_positive") })
                  .max(99999.99, { message: t("penalty_option.amount_max") }),
            ])
            .optional()
      ),
   });
};

export const assignAssetsValidationSchema = (
   t: any,
   options?: { mode?: "toSite" | "toGuard" | "toSiteThenGuard" | "toSupervisor" }
) => {
   const mode = options?.mode || "toSite";
   return z
      .object({
         toSiteId: z.string().optional().nullable(),
         toUserId: z.string().optional().nullable(),
         assetIds: z.array(z.string()).min(1, { message: t("asset.assets_required") }),
         notes: z
            .string()
            .trim()
            .max(ASSET_DESCRIPTION_MAX, { message: t("asset.notes_max") })
            .optional()
            .nullable(),
      })
      .superRefine((data, ctx) => {
         if (mode === "toSite" || mode === "toSiteThenGuard" || mode === "toSupervisor") {
            if (!data.toSiteId) {
               ctx.addIssue({
                  path: ["toSiteId"],
                  code: z.ZodIssueCode.custom,
                  message: t("asset.select_site_required"),
               });
            }
         }
         if (mode === "toSupervisor") {
            if (!data.toUserId) {
               ctx.addIssue({
                  path: ["toUserId"],
                  code: z.ZodIssueCode.custom,
                  message: t("asset.supervisor_required"),
               });
            }
         }
         if (mode === "toGuard" || mode === "toSiteThenGuard") {
            if (!data.toUserId) {
               ctx.addIssue({
                  path: ["toUserId"],
                  code: z.ZodIssueCode.custom,
                  message: t("asset.recipient_required"),
               });
            }
         }
      });
};

export const reassignGuardValidationSchema = (t: any) =>
   z.object({
      toGuardId: z.string().min(1, { message: t("asset.to_guard_required") }),
      notes: z
         .string()
         .trim()
         .max(ASSET_DESCRIPTION_MAX, { message: t("asset.notes_max") })
         .optional()
         .nullable(),
   });

export const sendNotificationValidationSchema = (t: any, options?: { isAdmin?: boolean; isCompanyActor?: boolean }) => {
   const contentSchema = z.object({
      title: z.string().trim().optional().default(""),
      description: z.string().trim().optional().default(""),
   });

   const requiredLangs = [
      "en",
      "ar",
      "hi",
      "ur",
   ];

   return z
      .object({
         contents: z.record(z.string(), contentSchema),
         targetType: z.enum(["company", "site_management", "site_supervisor", "guard"], {
            required_error: t("send_notification.target_type_required") || t("announcement.source_type_required") || "Visible To is required",
            invalid_type_error: t("send_notification.target_type_required") || t("announcement.source_type_required") || "Visible To is required",
         }),
         targetOwner: z.boolean().optional().default(false),
         roleIds: z.array(z.string()).default([]),
         siteIds: z.array(z.string()).default([]),
         guardIds: z.array(z.string()).default([]),
      })
      .superRefine((data, ctx) => {
         requiredLangs.forEach((lang) => {
            const title = (data.contents?.[lang]?.title || "").trim();
            const description = (data.contents?.[lang]?.description || "").trim();

            if (!title) {
               ctx.addIssue({
                  path: ["contents", lang, "title"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.title_required"),
               });
            } else if (title.length < 5) {
               ctx.addIssue({
                  path: ["contents", lang, "title"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.title_min"),
               });
            } else if (title.length > 100) {
               ctx.addIssue({
                  path: ["contents", lang, "title"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.title_max"),
               });
            }

            if (!description) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.description_required"),
               });
            } else if (description.length < 10) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.description_min"),
               });
            } else if (description.length > 500) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.description_max"),
               });
            }
         });

         const isAdmin = options?.isAdmin ?? true;
         const isCompanyActor = options?.isCompanyActor ?? false;
         const isSiteTarget =
            data.targetType === "site_management" || data.targetType === "site_supervisor";

         if (data.targetType === "company") {
            const hasOwner = data.targetOwner === true;
            const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

            if (isAdmin) {
               if (!hasOwner && !hasRoles) {
                  ctx.addIssue({
                     path: ["targetOwner"],
                     code: z.ZodIssueCode.custom,
                     message:
                        t("announcement.company_target_required") ||
                        "Select Company Owner and/or at least one Company Role",
                  });
               }
            } else if (!hasRoles) {
               ctx.addIssue({
                  path: ["roleIds"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_notification.role_ids_required"),
               });
            }
         }

         if (isCompanyActor && isSiteTarget && (!data.siteIds || data.siteIds.length === 0)) {
            ctx.addIssue({
               path: ["siteIds"],
               code: z.ZodIssueCode.custom,
               message:
                  data.targetType === "site_supervisor"
                     ? t("send_notification.site_supervisor_ids_required") ||
                       "Please select at least one site supervisor."
                     : t("send_notification.site_ids_required"),
            });
         }

         if (isCompanyActor && data.targetType === "guard" && (!data.guardIds || data.guardIds.length === 0)) {
            ctx.addIssue({
               path: ["guardIds"],
               code: z.ZodIssueCode.custom,
               message: t("send_notification.guard_ids_required") || "Please select at least one employee.",
            });
         }
      });
};

export const sendEmailValidationSchema = (
   t: any,
   options?: { isAdmin?: boolean; isCompanyActor?: boolean }
) => {
   const contentSchema = z.object({
      subject: z.string().trim().optional().default(""),
      description: z.string().trim().optional().default(""),
   });

   const requiredLangs = [
      "en",
      "ar",
      "hi",
      "ur",
      // "ne", // Nepali — temporarily disabled
      // "ta", // Tamil — temporarily disabled
   ];

   return z
      .object({
         contents: z.record(z.string(), contentSchema),
         targetType: z.enum(["company", "site_management", "site_supervisor", "guard"], {
            required_error:
               t("send_email.target_type_required") ||
               t("announcement.source_type_required") ||
               "Visible To is required",
            invalid_type_error:
               t("send_email.target_type_required") ||
               t("announcement.source_type_required") ||
               "Visible To is required",
         }),
         targetOwner: z.boolean().optional().default(false),
         roleIds: z.array(z.string()).default([]),
         siteIds: z.array(z.string()).default([]),
         guardIds: z.array(z.string()).default([]),
         attachments: z
            .array(
               z.object({
                  path: z.string().optional(),
                  name: z.string().optional(),
                  type: z.string().optional(),
                  size: z.number().optional(),
                  file: z.any().optional(),
                  fileUrl: z.string().optional(),
               })
            )
            .default([]),
      })
      .superRefine((data, ctx) => {
         requiredLangs.forEach((lang) => {
            const subject = (data.contents?.[lang]?.subject || "").trim();
            const descriptionHtml = data.contents?.[lang]?.description || "";
            const description = DOMPurify.sanitize(descriptionHtml, { ALLOWED_TAGS: [] })
               .replace(/\u00a0/g, " ")
               .trim();

            if (!subject) {
               ctx.addIssue({
                  path: ["contents", lang, "subject"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.subject_required"),
               });
            } else if (subject.length < 5) {
               ctx.addIssue({
                  path: ["contents", lang, "subject"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.subject_min"),
               });
            } else if (subject.length > 200) {
               ctx.addIssue({
                  path: ["contents", lang, "subject"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.subject_max"),
               });
            }

            if (!description) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.description_required"),
               });
            } else if (description.length < 10) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.description_min"),
               });
            } else if (description.length > 5000) {
               ctx.addIssue({
                  path: ["contents", lang, "description"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.description_max"),
               });
            }
         });

         const isAdmin = options?.isAdmin ?? true;
         const isCompanyActor = options?.isCompanyActor ?? false;
         const isSiteTarget =
            data.targetType === "site_management" || data.targetType === "site_supervisor";

         if (data.targetType === "company") {
            const hasOwner = data.targetOwner === true;
            const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

            if (isAdmin) {
               if (!hasOwner && !hasRoles) {
                  ctx.addIssue({
                     path: ["targetOwner"],
                     code: z.ZodIssueCode.custom,
                     message:
                        t("announcement.company_target_required") ||
                        "Select Company Owner and/or at least one Company Role",
                  });
               }
            } else if (!hasRoles) {
               ctx.addIssue({
                  path: ["roleIds"],
                  code: z.ZodIssueCode.custom,
                  message: t("send_email.role_ids_required"),
               });
            }
         }

         if (isCompanyActor && isSiteTarget && (!data.siteIds || data.siteIds.length === 0)) {
            ctx.addIssue({
               path: ["siteIds"],
               code: z.ZodIssueCode.custom,
               message:
                  data.targetType === "site_supervisor"
                     ? t("send_email.site_supervisor_ids_required") ||
                       t("send_notification.site_supervisor_ids_required") ||
                       "Please select at least one site supervisor."
                     : t("send_email.site_ids_required"),
            });
         }

         if (isCompanyActor && data.targetType === "guard" && (!data.guardIds || data.guardIds.length === 0)) {
            ctx.addIssue({
               path: ["guardIds"],
               code: z.ZodIssueCode.custom,
               message:
                  t("send_notification.guard_ids_required") ||
                  "Please select at least one employee.",
            });
         }
      });
};

const graceMinutesField = (requiredMessage: string, rangeMessage: string) =>
   z.preprocess(
      (value) => {
         if (value === null || value === undefined) return "";
         return String(value).trim();
      },
      z
         .string()
         .min(1, { message: requiredMessage })
         .refine((value) => Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 240, {
            message: rangeMessage,
         })
   );

type GraceMessage = (key: string, fallback: string) => string;

const graceMessage =
   (t?: (key: string, options?: Record<string, unknown>) => string): GraceMessage =>
   (key, fallback) =>
      t ? t(`grace_settings.${key}`, { defaultValue: fallback }) : fallback;

export const graceConfigValidationSchema = (
   requireTarget: boolean,
   t?: (key: string, options?: Record<string, unknown>) => string
) => {
   const message = graceMessage(t);
   return z.object({
      selectedTargetId: requireTarget
         ? z.string().min(1, { message: message("select_target", "Please select a target.") })
         : z.string().optional(),
      lateCheckInTime: graceMinutesField(
         message("late_required", "Late check-in grace is required."),
         message("late_range", "Late check-in grace must be an integer between 0 and 240 minutes.")
      ),
      earlyCheckOutTime: graceMinutesField(
         message("early_required", "Early check-out grace is required."),
         message("early_range", "Early check-out grace must be an integer between 0 and 240 minutes.")
      ),
   });
};

export const guardGroupValidationSchema = (
   t?: (key: string, options?: Record<string, unknown>) => string
) => {
   const message = graceMessage(t);
   return z.object({
      name: z
         .string()
         .trim()
         .min(1, { message: message("group_name_required", "Group name is required.") })
         .max(100, { message: message("group_name_max", "Group name must be at most 100 characters.") }),
      description: z
         .string()
         .max(500, { message: message("description_max", "Description must be at most 500 characters.") })
         .optional(),
   });
};
