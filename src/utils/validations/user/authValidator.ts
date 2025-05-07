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

const generateGoogle2faValidator = z.object({
  email: z
    .string({ required_error: "Email is required!" })
    .email({ message: "Please enter a valid email address" })
    .min(1, "Email is required!"),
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

export default {
  loginValidator,
  generateGoogle2faValidator,
  google2faCheckValidator,
  forgotPasswordValidator,
};
