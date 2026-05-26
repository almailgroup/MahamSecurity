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
      // password: z
      // .string({
      //   required_error: req.t("validation.password_required"),
      //   invalid_type_error: req.t("validation.password_string"),
      // })
      // .min(6, req.t("validation.password_min"))
      // .max(20, req.t("validation.password_max"))
      // .regex(
      //   /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
      //   req.t("validation.password_complexity")
      // ),
      mobile: z.string().optional(),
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
      if (data?.type == 1 && data?.mobile && data.mobile.length > 20) {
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
  z
    .object({
      otp: z
        .string({ required_error: req.t("validation.otp_required") })
        .min(1, req.t("validation.otp_required")),
    })

const google2faVerifyValidator = (req: Request) =>
  z
    .object({
      otp: z
        .string({ required_error: req.t("validation.otp_required") })
        .min(1, req.t("validation.otp_required")),
    })

const google2faCheckLoginTimeValidator = (req: Request) =>
  z
    .object({
      type: z
        .number({ required_error: req.t("validation.type_required") })
        .int()
        .min(1)
        .max(2),

      otp: z
        .string({ required_error: req.t("validation.otp_required") })
        .min(1, req.t("validation.otp_required")),

      mobile: z.string().optional(),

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
      if (data?.type == 1 && data?.mobile && data.mobile.length > 20) {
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
      if (data.mobile?.length > 20) {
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
    verifyType: z
      .number({ required_error: req.t("validation.verify_type_required") })
      .int()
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
      // password: z
      //   .string({ required_error: req.t("validation.password_required") })
      //   .min(8, req.t("validation.password_min"))
      //   .regex(/[A-Z]/, req.t("validation.password_uppercase"))
      //   .regex(/[a-z]/, req.t("validation.password_lowercase"))
      //   .regex(/\d/, req.t("validation.password_number"))
      //   .regex(/[!@#$%^&*(),.?":{}|<>]/, req.t("validation.password_special")),
      password: z
      .string({
        required_error: req.t("validation.password_required"),
        invalid_type_error: req.t("validation.password_string"),
      })
      .min(8, req.t("validation.password_min"))
      .max(20, req.t("validation.password_max"))
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
        req.t("validation.password_complexity")
      ),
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
          message: req.t("validation.confirm_password_mismatch"),
        });
      }
    });

const changePasswordValidator = (req: Request) =>
  z
    .object({
      currentPassword: z.string({ required_error: req.t("validation.current_password_required") }),
      newPassword: z
      .string({
        required_error: req.t("validation.password_required"),
        invalid_type_error: req.t("validation.password_string"),
      })
      .min(8, req.t("validation.password_min"))
      .max(20, req.t("validation.password_max"))
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
        req.t("validation.password_complexity")
      ),
      // newPassword: z
      //   .string({ required_error: req.t("validation.new_password_required") })
      //   .min(8, req.t("validation.password_min"))
      //   .max(50, req.t("validation.password_max"))
      //   .regex(/[A-Z]/, req.t("validation.password_uppercase"))
      //   .regex(/[a-z]/, req.t("validation.password_lowercase"))
      //   .regex(/\d/, req.t("validation.password_number"))
      //   .regex(/[!@#$%^&*(),.?":{}|<>]/, req.t("validation.password_special")),
      confirmPassword: z.string({
        required_error: req.t("validation.confirm_password_required"),
      }),
    })
    .superRefine((data, ctx: any) => {
      if (!data.currentPassword || data.currentPassword.trim() === "") {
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
          message: req.t("validation.confirm_password_mismatch"),
        });
      }
    });

const pushtokenValidator = (req: Request) => z.object({
  pushToken: z
    .string({ required_error: req.t('pushToken.pushToken_required') })
})

const forgetPasswordGuardValidator = (req: Request) =>
  z
    .object({
      guardId: z
        .string({ required_error: req.t("validation.guard_id_required") })
        .min(1, req.t("validation.guard_id_required")),
      newPassword: z
        .string({
          required_error: req.t("validation.password_required"),
          invalid_type_error: req.t("validation.password_string"),
        })
        .min(8, req.t("validation.password_min"))
        .max(20, req.t("validation.password_max"))
        .regex(
          /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
          req.t("validation.password_complexity")
        ),
      confirmPassword: z.string({
        required_error: req.t("validation.confirm_password_required"),
      }),
      otp: z.string().optional(),
    })
    .superRefine((data, ctx: any) => {
      if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          path: ["confirmPassword"],
          message: req.t("validation.confirm_password_mismatch"),
        });
      }
    });

const changePasswordGuardSiteValidator = (req: Request) =>
  z
    .object({
      guardId: z.string().optional(),
      siteId: z.string().optional(),
      supervisorId: z.string().optional(),
      newPassword: z
        .string({
          required_error: req.t("validation.password_required"),
          invalid_type_error: req.t("validation.password_string"),
        })
        .min(8, req.t("validation.password_min"))
        .max(20, req.t("validation.password_max"))
        .regex(
          /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
          req.t("validation.password_complexity")
        ),
      confirmPassword: z.string({
        required_error: req.t("validation.confirm_password_required"),
      }),
    })
    .superRefine((data, ctx: any) => {
      const idCount = [data.guardId, data.siteId, data.supervisorId].filter(Boolean).length;

      // Ensure exactly one target ID is provided
      if (idCount === 0) {
        ctx.addIssue({
          path: ["guardId"],
          message: req.t("validation.guard_or_site_id_required"),
        });
      }

      if (idCount > 1) {
        ctx.addIssue({
          path: ["guardId"],
          message: req.t("validation.only_one_id_allowed"),
        });
      }

      if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          path: ["confirmPassword"],
          message: req.t("validation.confirm_password_mismatch"),
        });
      }
    });

export default {
  loginValidator,
  google2faCheckValidator,
  google2faVerifyValidator,
  google2faCheckLoginTimeValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resendOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
  pushtokenValidator,
  changePasswordGuardSiteValidator,
};
