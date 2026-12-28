import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { IDENTITY_PROBLEM_KEYS, parseIdentity } from "@/lib/identity";
import { defaultCountry, digitsOnly, MOBILE_DIGITS } from "@/lib/phone";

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

/**
 * The one "Email or mobile number" field (sign-in and forgot password). A number without a country
 * code takes the Country code choice, which only matters to the server, so it is checked there.
 */
export const identityField = z.string().trim().superRefine((value, context) => {
  const parsed = parseIdentity(value, defaultCountry.dial);
  if (!parsed.ok) context.addIssue({ code: "custom", message: IDENTITY_PROBLEM_KEYS[parsed.problem] });
});

const dial = z.string().optional();

export const identityLoginSchema = z.object({ identity: identityField, dial, password });
export const identityOnlySchema = z.object({ identity: identityField, dial });
