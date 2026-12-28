/**
 * Form checks with the server's own limits (utils/validations/company/companyValidator.ts and
 * package/packageValidator.ts). Messages are dictionary keys. The server checks everything again.
 */
import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { meetsPasswordRules } from "@/lib/password-rules";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

import { isAfterToday, isoDay } from "./dates";

const message = (key: MessageKey) => ({ error: key });

/** PERSON_NAME_PATTERN in the backend: letters (any language), spaces and hyphens, with at least one letter, not starting with a hyphen. */
export const PERSON_NAME = /^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;
/** The backend's company name rule: letters, marks, digits, spaces and . & ' - ( ), with a letter. */
export const COMPANY_NAME = /^(?=.*\p{L})[\p{L}\p{M}0-9\s.&'\-()]+$/u;
/** zod's email rule is close to the server's validator; the server has the last word. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** A field that is missing from what was sent counts as empty, so it gets its own message. */
const field = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" ? value : value === undefined || value === null ? "" : String(value)),
    schema,
  );

const cmpName = field(
  z
    .string()
    .trim()
    .min(1, message("companies.form.errors.cmpNameRequired"))
    .refine(
      (value) => value === "" || (value.length >= 2 && value.length <= 100),
      message("companies.form.errors.cmpNameLength"),
    )
    .refine(
      (value) => value.length < 2 || value.length > 100 || COMPANY_NAME.test(value),
      message("companies.form.errors.cmpNameChars"),
    ),
);

const ownerName = field(
  z
    .string()
    .trim()
    .min(1, message("companies.form.errors.nameRequired"))
    .refine(
      (value) => value === "" || (value.length >= 2 && value.length <= 100),
      message("companies.form.errors.nameLength"),
    )
    .refine(
      (value) => value.length < 2 || value.length > 100 || PERSON_NAME.test(value),
      message("companies.form.errors.nameChars"),
    ),
);

const email = field(
  z
    .string()
    .trim()
    .min(1, message("companies.form.errors.emailRequired"))
    .refine((value) => value === "" || value.length <= 100, message("companies.form.errors.emailLength"))
    .refine(
      (value) => value === "" || value.length > 100 || EMAIL.test(value),
      message("companies.form.errors.emailInvalid"),
    ),
);

const dial = field(z.string().regex(/^\d{1,4}$/, message("companies.form.errors.mobileInvalid")));

const mobile = field(
  z
    .string()
    .transform(digitsOnly)
    .pipe(
      z
        .string()
        .min(1, message("companies.form.errors.mobileRequired"))
        .refine((value) => value === "" || MOBILE_DIGITS.test(value), message("companies.form.errors.mobileInvalid")),
    ),
);

const packageId = field(z.string().regex(OBJECT_ID, message("companies.form.errors.packageRequired")));
const expiryDate = field(
  z
    .string()
    .min(1, message("companies.form.errors.expiryRequired"))
    .refine((value) => value === "" || Boolean(isoDay(value)), message("companies.form.errors.expiryRequired")),
);

/** "+965 50001234" must fit the server's 8 to 20 characters. */
const mobileFits = (values: { dial: string; mobile: string }) =>
  !MOBILE_DIGITS.test(values.mobile) || formatMobile(values.dial, values.mobile).length <= 20;

export type CompanyFormMode = { mode: "add" } | { mode: "edit"; packageEditable: boolean; zone: string };

/**
 * Add: every field. Edit: no password; package and end day only when the current package has
 * ended (the server ignores them before that), and the time zone is fixed (`zone`).
 */
const base = { cmpName, name: ownerName, email, dial, mobile };
const mobileFitsRule = { ...message("companies.form.errors.mobileLength"), path: ["mobile"] };

/** Add: every field. */
export const companyAddSchema = z
  .object({
    ...base,
    password: field(
      z
        .string()
        .min(1, message("companies.form.errors.passwordRequired"))
        .refine((value) => value === "" || meetsPasswordRules(value), message("password.errors.rules")),
    ),
    packageId,
    attendanceTimezone: field(z.string().min(1, message("companies.form.errors.timezoneRequired"))),
    expiryDate,
  })
  .refine(mobileFits, mobileFitsRule)
  .refine((values) => !isoDay(values.expiryDate) || isAfterToday(values.expiryDate, values.attendanceTimezone), {
    ...message("companies.form.errors.expiryFuture"),
    path: ["expiryDate"],
  });

/** Edit while the package still runs: no password, no package, no end day (the server ignores them). */
export const companyEditSchema = z.object(base).refine(mobileFits, mobileFitsRule);

/** Edit after the package has ended: the package and a new end day too. */
export function companyRenewingEditSchema(zone: string) {
  return z
    .object({ ...base, packageId, expiryDate })
    .refine(mobileFits, mobileFitsRule)
    .refine((values) => !isoDay(values.expiryDate) || isAfterToday(values.expiryDate, zone), {
      ...message("companies.form.errors.expiryFuture"),
      path: ["expiryDate"],
    });
}

/**
 * The schema for a form: add (every field), or edit — no password; package and end day only when
 * the current package has ended (the server ignores them before that); the time zone is fixed.
 */
export function companySchema(mode: CompanyFormMode) {
  if (mode.mode === "add") return companyAddSchema;
  return mode.packageEditable ? companyRenewingEditSchema(mode.zone) : companyEditSchema;
}

/** What the company form sends (fields it does not show are left out). */
export type CompanyFormValues = {
  cmpName: string;
  name: string;
  email: string;
  dial: string;
  mobile: string;
  password?: string;
  packageId?: string;
  attendanceTimezone?: string;
  expiryDate?: string;
};

/** Renew package: only the package and the new end day. */
export function renewSchema(zone: string) {
  return z
    .object({ packageId, expiryDate })
    .refine((values) => !isoDay(values.expiryDate) || isAfterToday(values.expiryDate, zone), {
      ...message("companies.form.errors.expiryFuture"),
      path: ["expiryDate"],
    });
}

/* ---------------------------------------------------------------------------------------------- */
/* Packages                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

export const LIMIT_MAX = 99_999;
export const AMOUNT_MAX = 99_999.999;

const AMOUNT = /^\d+(\.\d{1,3})?$/;
const WHOLE = /^\d+$/;

const limit = field(
  z
    .string()
    .trim()
    .min(1, message("packages.form.errors.limitRequired"))
    .refine(
      (value) => value === "" || (WHOLE.test(value) && Number(value) >= 1 && Number(value) <= LIMIT_MAX),
      message("packages.form.errors.limitInvalid"),
    )
    .transform(Number),
);

export const packageSchema = z.object({
  title: field(
    z
      .string()
      .trim()
      .min(1, message("packages.form.errors.titleRequired"))
      .refine(
        (value) => value === "" || (value.length >= 2 && value.length <= 50),
        message("packages.form.errors.titleLength"),
      ),
  ),
  amount: field(
    z
      .string()
      .trim()
      .min(1, message("packages.form.errors.amountRequired"))
      .refine(
        (value) => value === "" || (AMOUNT.test(value) && Number(value) > 0),
        message("packages.form.errors.amountInvalid"),
      )
      .refine((value) => !AMOUNT.test(value) || Number(value) <= AMOUNT_MAX, message("packages.form.errors.amountMax"))
      .transform(Number),
  ),
  guardLimit: limit,
  siteLimit: limit,
});

export type PackageValues = z.infer<typeof packageSchema>;
