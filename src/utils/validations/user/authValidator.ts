import { z } from "zod";
import { Request } from "express";

const loginValidator = (req: Request) =>
  z
    .object({
      type: z
        .number({ required_error: req.t("validation.type_required") })
        .int()
        .min(1)
        .max(2),
      password: z
        .string({ required_error: req.t("validation.password_required") })
        .min(1, req.t("validation.password_required")),
      mobile: z.preprocess((value) => {
        return typeof value === "string" ? value.replace(/[\s+]/g, "") : value;
      }, z.string().optional()),
      email: z.string().email(req.t("validation.invalid_email")).optional(),
    })
    .superRefine((data, ctx: any) => {
      if (data?.type == 1 && !data?.mobile) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_required"),
        });
      }
      if (data?.type == 1 && data?.mobile && data.mobile.length < 8) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_min"),
        });
      }
      if (data?.type == 1 && data?.mobile && data.mobile.length > 14) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_max"),
        });
      }
      if (data.type === 2 && !data?.email) {
        ctx.addIssue({
          path: ["email"],
          message: req.t("validation.email_required"),
        });
      }
    });

const google2faCheckValidator = (req: Request) =>
  z.object({
    email: z
      .string({ required_error: req.t("validation.email_required") })
      .email(req.t("validation.email_invalid"))
      .min(1, req.t("validation.email_required")),
    otp: z
      .string({ required_error: req.t("validation.otp_required") })
      .min(1, req.t("validation.otp_required")),
  });

const forgotPasswordValidator = (req: Request) =>
  z
    .object({
      type: z
        .number({ required_error: req.t("validation.type_required") })
        .int()
        .min(1)
        .max(2),
      mobile: z.string().optional(),
      email: z.string().optional(),
    })
    .superRefine((data, ctx: any) => {
      if (data?.type == 1 && !data.mobile) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_required"),
        });
      }
      if (data?.mobile?.length < 8) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_min"),
        });
      }
      if (data.mobile?.length > 14) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_max"),
        });
      }
      if (data.type === 2 && !data.email) {
        ctx.addIssue({
          path: ["email"],
          message: req.t("validation.email_required"),
        });
      }
    });

const verifyOtpValidator = (req: Request) =>
  z.object({
    serviceType: z
      .number({ required_error: req.t("validation.service_type_required") })
      .int()
      .min(1, req.t("validation.service_type_invalid"))
      .max(2, req.t("validation.service_type_invalid")),
    type: z
      .number({ required_error: req.t("validation.type_required") })
      .int()
      .min(1, req.t("validation.type_invalid"))
      .max(2, req.t("validation.type_invalid")),
    otp: z.union([
      z.string().refine((val) => /^\d{4}$/.test(val), {
        message: req.t("validation.otp_invalid"),
      }),
      z.number().refine((val) => val >= 1000 && val <= 9999, {
        message: req.t("validation.otp_invalid"),
      }),
    ]),
    token: z.string({ required_error: req.t("validation.token_required") }),
    mainToken: z.string().optional(),
  });

export const resendOtpValidator = (req: Request) =>
  z.object({
    preToken: z.string({
      required_error: req.t("validation.pretoken_required"),
    }),
  });

const resetPasswordValidator = (req: Request) =>
  z
    .object({
      password: z
        .string({ required_error: req.t("validation.password_required") })
        .min(8, req.t("validation.password_min"))
        .regex(/[A-Z]/, req.t("validation.password_uppercase"))
        .regex(/[a-z]/, req.t("validation.password_lowercase"))
        .regex(/\d/, req.t("validation.password_number"))
        .regex(/[!@#$%^&*(),.?":{}|<>]/, req.t("validation.password_special")),
      token: z.string({ required_error: req.t("validation.token_required") }),
      confirmPassword: z.string({
        required_error: req.t("validation.confirm_password_required"),
      }),
      type: z
        .number({ required_error: req.t("validation.type_required") })
        .int()
        .min(1)
        .max(2),
    })
    .superRefine((data, ctx: any) => {
      if (data.password !== data.confirmPassword) {
        ctx.addIssue({
          path: ["confirmPassword"],
          message: req.t("validation.password_mismatch"),
        });
      }
    });

const changePasswordValidator = (req: Request) =>
  z
    .object({
      currentPassword: z.string().optional(),
      isPasswordSet: z.boolean().optional(),
      newPassword: z
        .string({ required_error: req.t("validation.new_password_required") })
        .min(8, req.t("validation.password_min"))
        .max(50, req.t("validation.password_max"))
        .regex(/[A-Z]/, req.t("validation.password_uppercase"))
        .regex(/[a-z]/, req.t("validation.password_lowercase"))
        .regex(/\d/, req.t("validation.password_number"))
        .regex(/[!@#$%^&*(),.?":{}|<>]/, req.t("validation.password_special")),
      confirmPassword: z.string({
        required_error: req.t("validation.confirm_password_required"),
      }),
    })
    .superRefine((data, ctx: any) => {
      if (
        !data.isPasswordSet &&
        (!data.currentPassword || data.currentPassword.trim() === "")
      ) {
        ctx.addIssue({
          path: ["currentPassword"],
          message: req.t("validation.current_password_required"),
        });
      }
      if (data.currentPassword === data.newPassword) {
        ctx.addIssue({
          path: ["newPassword"],
          message: req.t("validation.new_password_same"),
        });
      }

      if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          path: ["confirmPassword"],
          message: req.t("validation.password_mismatch"),
        });
      }
    });

export default {
  loginValidator,
  google2faCheckValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resendOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
};
