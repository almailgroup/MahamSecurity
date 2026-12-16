import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { digitsOnly, MOBILE_DIGITS } from "@/lib/phone";

const message = (key: MessageKey) => ({ error: key });

export const emailField = z
  .string()
  .trim()
  .min(1, message("auth.errors.emailRequired"))
  .pipe(z.email(message("auth.errors.emailInvalid")));

export const mobileFields = {
  dial: z.string().min(1, message("auth.errors.countryRequired")),
  mobile: z
    .string()
    .transform(digitsOnly)
    .pipe(
      z
        .string()
        .min(1, message("auth.errors.mobileRequired"))
        .regex(MOBILE_DIGITS, message("auth.errors.mobileInvalid")),
    ),
};

const password = z.string().min(1, message("auth.errors.passwordRequired"));

/** Sign-in fields. Messages are dictionary keys, translated where they are shown. */
export const emailLoginSchema = z.object({ email: emailField, password });
export const mobileLoginSchema = z.object({ ...mobileFields, password });

export const codeSchema = (length: 4 | 6) =>
  z.object({
    code: z
      .string()
      .regex(new RegExp(`^\\d{${length}}$`), message(length === 6 ? "auth.errors.code6" : "auth.errors.code4")),
  });

/** The same identity fields without a password (forgot password). */
export const emailOnlySchema = z.object({ email: emailField });
export const mobileOnlySchema = z.object(mobileFields);
