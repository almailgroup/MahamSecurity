import { z } from "zod";

const loginValidator = z
  .object({
    type: z.number({ required_error: "Type is required!" }).int().min(1).max(2),
    password: z
      .string({ required_error: "Password is required!" })
      .min(1, "Password is required!"),
    mobile: z.preprocess((value) => {
      return typeof value === "string" ? value.replace(/[\s+]/g, "") : value;
    }, z.string().optional()),
    email: z.string().email("Invalid email format").optional(),
  })
  .superRefine((data, ctx: any) => {
    if (data?.type == 1 && !data?.mobile) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number is required!",
      });
    }
    if (data?.type == 1 && data?.mobile && data.mobile.length < 8) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number must be at least 8 digits",
      });
    }
    if (data?.type == 1 && data?.mobile && data.mobile.length > 14) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number cannot exceed 14 digits",
      });
    }
    if (data.type === 2 && !data?.email) {
      ctx.addIssue({
        path: ["email"],
        message: "Email address is required!",
      });
    }
  });

const google2faCheckValidator = z.object({
  email: z
    .string({ required_error: "Email is required!" })
    .email({ message: "Please enter a valid email address" })
    .min(1, "Email is required!"),
  otp: z
    .string({ required_error: "Otp is required!" })
    .min(1, "Otp is required!"),
});

const forgotPasswordValidator = z
  .object({
    type: z.number({ required_error: "Type is required!" }).int().min(1).max(2),
    mobile: z.string().optional(),
    email: z.string().optional(),
  })
  .superRefine((data, ctx: any) => {
    if (data?.type == 1 && !data?.mobile) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number is required.",
      });
    }
    if (data?.type == 1 && data?.mobile && data.mobile.length < 8) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number must be at least 8 digits",
      });
    }
    if (data?.type == 1 && data?.mobile && data.mobile.length > 14) {
      ctx.addIssue({
        path: ["mobile"],
        message: "Mobile number cannot exceed 14 digits",
      });
    }
    if (data.type === 2 && !data?.email) {
      ctx.addIssue({
        path: ["email"],
        message: "Email address is required.",
      });
    }
    if (data.type === 2 && data?.email) {
      try {
        z.string().email().parse(data.email);
      } catch (e) {
        ctx.addIssue({
          path: ["email"],
          message: "Invalid email format.",
        });
      }
    }
  });

const resetPatientPasswordValidator = z
  .object({
    password: z
      .string({ required_error: "Password is required." })
      .min(8, "Password must be at least 8 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/\d/, "Password must contain at least one number")
      .regex(
        /[!@#$%^&*(),.?":{}|<>]/,
        "Password must contain at least one special character"
      ),
    token: z.string({ required_error: "Token is required." }),
    confirmPassword: z.string({
      required_error: "Confirm password is required.",
    }),
    type: z.number({ required_error: "Type is required." }).int().min(1).max(2),
  })
  .superRefine((data, ctx: any) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        path: ["confirmPassword"],
        message: "Passwords must match.",
      });
    }
  });

const changePasswordValidator = z
  .object({
    currentPassword: z.string().optional(),
    isPasswordSet: z.boolean().optional(),
    newPassword: z
      .string({ required_error: "New password is required." })
      .min(8, "Password must be at least 8 characters long")
      .max(50, "Password cannot exceed 50 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/\d/, "Password must contain at least one number")
      .regex(
        /[!@#$%^&*(),.?":{}|<>]/,
        "Password must contain at least one special character"
      ),
    confirmPassword: z.string({
      required_error: "Confirm password is required.",
    }),
  })
  .superRefine((data, ctx: any) => {
    if (
      !data.isPasswordSet &&
      (!data.currentPassword || data.currentPassword.trim() === "")
    ) {
      ctx.addIssue({
        path: ["currentPassword"],
        message: "Current password is required.",
      });
    }
    if (data.currentPassword == data.newPassword) {
      ctx.addIssue({
        path: ["newPassword"],
        message: "New password must be different from the old password.",
      });
    }

    if (data.newPassword != data.confirmPassword) {
      ctx.addIssue({
        path: ["confirmPassword"],
        message: "Confirm passwords do not match new password.",
      });
    }
  });

export default {
  loginValidator,
  google2faCheckValidator,
  forgotPasswordValidator,
  resetPatientPasswordValidator,
  changePasswordValidator,
};
