import { z } from "zod";
import DOMPurify from "dompurify"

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
    mobile: z.string().optional()
  });

export const loginMobileValidationSchema = (t: any) =>
  z.object({
    mobile: z.string().nonempty({ message: t("account.mobile_required") }).min(8, t("account.mobile_min"))
      .max(16, t("account.mobile_max")),
    password: z
      .string()
      .trim()
      .min(1, { message: t("auth.password_required") }),
    email: z.string().optional()
  });

export const forgotPasswordEmailValidationSchema = (t: any) =>
  z.object({
    email: z
      .string()
      .trim()
      .email({ message: t("account.email_invalid") })
      .nonempty({ message: t("account.email_required") }),
    mobile: z.string().optional()
  });

export const forgotPasswordMobileValidationSchema = (t: any) =>
  z.object({
    mobile: z.string().nonempty({ message: t("account.mobile_required") }).min(8, t("account.mobile_min"))
      .max(16, t("account.mobile_max")),
    email: z.string().optional()
  });

export const twoFaValidationSchema = (t: any) => z.object({
  otp: z
    .string()
    .trim()
    .nonempty({ message: t("account.otp_required") }),
});

export const otpVerifySchema = (t: any) => z.object({
  otp: z
    .string()
    .trim()
    .nonempty({ message: t("account.otp_required") }),
});

export const resetPasswordSchema = (t: any) => {
  return z.object({
    password: z
      .string()
      .trim()
      .min(1, { message: t("auth.password_required") })
      .min(8, { message: t("change_password.new_min") })
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
        message: t("change_password.password_format"),
      }),
    confirmPassword: z
      .string()
      .min(1, { message: t("change_password.confirm_required") })
  })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("change_password.mismatch"),
      path: ["confirmPassword"],
    })
};

export const getAccountSchema = (t: any) => z.object({
  name: z
    .string()
    .nonempty({ message: t("account.name_required") })
    .regex(/^[A-Za-z\s]+$/, { message: t("account.name_only_letters") })
    .min(2, { message: t("account.name_min") })
    .max(50, { message: t("account.name_max") }),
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

export const getNewEmailSchema = (t: any) => z.object({
  email: z
    .string()
    .trim()
    .email({ message: t("account.email_invalid") })
    .min(1, { message: t("account.email_required") })
});

export const getNewMobileSchema = (t: any) => z.object({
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
      .min(8, { message: t("change_password.new_min") })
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

export const companyValidationSchema = (t: any, isEdit = false) =>
  z.object({
    name: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: t("company_module.name_required"),
      })
        .min(2, { message: t("company_module.name_min") })
        .max(100, { message: t("company_module.name_max") })
    ),

    email: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: t("company_module.email_required"),
      })
        .email({ message: t("company_module.email_invalid") })
    ),

    password: z.preprocess(
      (val) => val === "" ? undefined : val,
      isEdit
        ? z.string().max(200, { message: t("company_module.password_max") }).optional()
        : z.string({
          required_error: t("company_module.password_required"),
        })
          .min(8, { message: t("company_module.password_min") })
          .max(200, { message: t("company_module.password_max") })
    ),

    mobile: z.preprocess(
      (value) => {
        if (typeof value === "string") {
          const cleaned = value.replace(/[\s+]/g, "");
          return cleaned === "" ? undefined : cleaned;
        }
        return value;
      },
      z.string({
        required_error: t("company_module.mobile_required"),
      })
        .min(8, { message: t("company_module.mobile_min") })
        .max(16, { message: t("company_module.mobile_max") })
    ),

    packageId: z.string({
      required_error: t("company_module.package_required"),
    }).refine(val => val && val !== "loading" && val !== "error", {
      message: t("company_module.package_required"),
    }),


    expiryDate: z.preprocess(
      (val) => val instanceof Date && !isNaN(val.getTime()) ? val : undefined,
      z.date({
        required_error: t("company_module.expiry_date_required"),
        invalid_type_error: t("company_module.expiry_date_invalid"),
      }).refine(date => {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // ignore time
        return date >= today;
      }, {
        message: t("company_module.expiry_date_future"),
      })
    ),
  });


export const guardTypeValidationSchema = (t: any, isEdit = false) =>
  z.object({
    title: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: t("guard_type_module.name_required"),
      })
        .min(2, { message: t("guard_type_module.name_min") })
        .max(100, { message: t("guard_type_module.name_max") })
    ),
  });


export const siteValidationSchema = (t: any) =>
  z.object({
    name: z
      .string()
      .trim()
      .nonempty({ message: t("site.name_required") })
      .min(1, { message: t("site.name_required") })
      .max(100, { message: t("site.name_max") }),

    email: z
      .string()
      .trim()
      .nonempty({ message: t("site.email_required") })
      .email({ message: t("site.email_invalid") }),

    mobile: z
      .string()
      .trim()
      .nonempty({ message: t("site.mobile_required") })
      .min(8, { message: t("site.mobile_min") })
      .max(16, { message: t("site.mobile_max") }),

    password: z
      .string()
      .trim()
      .nonempty({ message: t("site.password_required") })
      .min(8, { message: t("site.password_min") })
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
        message: t("site.password_format"),
      }),

    address: z
      .string()
      .trim()
      .nonempty({ message: t("site.address_required") })
      .min(5, { message: t("site.address_min") }),

    countryId: z
      .string()
      .nonempty({ message: t("site.country_required") }),

    stateId: z
      .string()
      .nonempty({ message: t("site.state_required") }),

    cityId: z
      .string()
      .nonempty({ message: t("site.city_required") }),
  });

export const siteEditValidationSchema = (t: any) =>
  z.object({
    name: z
      .string()
      .trim()
      .nonempty({ message: t("site.name_required") })
      .min(1, { message: t("site.name_required") })
      .max(100, { message: t("site.name_max") }),

    email: z
      .string()
      .trim()
      .nonempty({ message: t("site.email_required") })
      .email({ message: t("site.email_invalid") }),

    mobile: z
      .string()
      .trim()
      .nonempty({ message: t("site.mobile_required") })
      .min(8, { message: t("site.mobile_min") })
      .max(16, { message: t("site.mobile_max") }),

    address: z
      .string()
      .trim()
      .nonempty({ message: t("site.address_required") })
      .min(5, { message: t("site.address_min") }),

    countryId: z
      .string()
      .nonempty({ message: t("site.country_required") }),

    stateId: z
      .string()
      .nonempty({ message: t("site.state_required") }),

    cityId: z
      .string()
      .nonempty({ message: t("site.city_required") }),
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
        const hostRegex = /^(([a-zA-Z0-9]|[a-zA-Z0-9][a-zA-Z0-9\-]*[a-zA-Z0-9])\.)*([A-Za-z0-9]|[A-Za-z0-9][A-Za-z0-9\-]*[A-Za-z0-9])$/;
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