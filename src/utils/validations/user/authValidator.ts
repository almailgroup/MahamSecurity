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

export default {
  loginValidator,
};
