// validations.ts
import { z } from "zod";

export const getLoginValidationSchema = (t: any) =>
  z.object({
    emailOrMobile: z
      .string()
      .trim()
      .nonempty({ message: t("auth.email_or_mobile_required") })
      .refine((value) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const mobileRegex = /^[0-9]{8,16}$/;
        return emailRegex.test(value) || mobileRegex.test(value);
      }, {
        message: t("auth.invalid_email_or_mobile"),
      }),
    password: z
      .string()
      .trim()
      .min(1, { message: t("auth.password_required") }),
  });
