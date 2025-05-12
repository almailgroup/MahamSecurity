import { z } from "zod";
import DOMPurify from "dompurify"

export const loginValidationSchema = (t: any) =>
  z.object({
    emailOrMobile: z
      .string()
      .trim()
      .min(1, { message: t("auth.email_or_mobile_required") })
      .refine(
        (value) => {
          if (!value) return true;
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          const mobileRegex = /^\+?[0-9]{8,16}$/;
          return emailRegex.test(value) || mobileRegex.test(value);
        },
        {
          message: t("auth.invalid_email_or_mobile"),
        }
      ),

    password: z
      .string()
      .trim()
      .min(1, { message: t("auth.password_required") }),
  });

export const twoFaValidationSchema = (t: any) => z.object({
  otp: z
    .string()
    .trim()
    .nonempty({ message: t("account.otp_required") }),
});

export const getAccountSchema = (t: any) => z.object({
  firstName: z
    .string()
    .nonempty({ message: t("account.first_name_required") })
    .regex(/^[A-Za-z\s]+$/, { message: t("account.first_name_only_letters") })
    .min(2, { message: t("account.first_name_min") })
    .max(50, { message: t("account.first_name_max") }),
  lastName: z
    .string()
    .nonempty({ message: t("account.last_name_required") })
    .regex(/^[A-Za-z\s]+$/, { message: t("account.last_name_only_letters") })
    .min(2, { message: t("account.last_name_min") })
    .max(50, { message: t("account.last_name_max") }),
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

export const getChangePasswordSchema = (t: any) => {
  return z.object({
    currentPassword: z
      .string()
      .nonempty({ message: t("change_password.current_required") }),
    newPassword: z
      .string()
      .nonempty({ message: t("change_password.new_password_required") })
      .min(6, { message: t("change_password.new_min") })
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
        message: t("change_password.new_format"),
      }),
    confirmPassword: z
      .string()
      .nonempty({ message: t("change_password.confirm_required") }),
  })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: t("change_password.mismatch"),
      path: ["confirmPassword"],
    })
    .refine((data) => data.newPassword !== data.currentPassword, {
      message: t("change_password.same_as_old"),
      path: ["newPassword"],
    });
};

