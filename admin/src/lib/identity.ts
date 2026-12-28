import type { MessageKey } from "@/i18n/types";

import { countries, defaultCountry, formatMobile, MOBILE_DIGITS } from "./phone";

/**
 * The one "Email or mobile number" field of the sign-in and forgot-password pages.
 * - anything with "@" is an email address;
 * - `+965 5000 1234`, `+96550001234`, `0096550001234`: the country code is in the text;
 * - `50001234` (no code): the code comes from the Country code choice (Kuwait unless changed).
 * The backend wants `{ type: 2, email }` or `{ type: 1, mobile: "+965 50001234" }`.
 */
export type Identity = { type: 2; email: string } | { type: 1; mobile: string };

export type IdentityResult = { ok: true; identity: Identity } | { ok: false; problem: IdentityProblem };

export const IDENTITY_PROBLEM_KEYS = {
  required: "welcome.errors.identityRequired",
  email: "auth.errors.emailInvalid",
  mobile: "welcome.errors.mobileInvalid",
  country: "welcome.errors.countryUnknown",
  unreadable: "welcome.errors.identityInvalid",
} as const satisfies Record<string, MessageKey>;

export type IdentityProblem = keyof typeof IDENTITY_PROBLEM_KEYS;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 254;

/** Dial codes, longest first, so `+971…` is not read as `+97…`. */
const dialCodes = [...new Set(countries.map((country) => country.dial))].sort((a, b) => b.length - a.length);

/** Spaces, dashes, dots and brackets people type inside numbers; Arabic-Indic digits become Latin. */
function normaliseNumber(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\s().\-\u200e\u200f]/g, "");
}

/** True when the text is a phone number that carries its own country code (`+…` or `00…`). */
export function hasCountryCode(value: string): boolean {
  const number = normaliseNumber(value.trim());
  return number.startsWith("+") || number.startsWith("00");
}

/** True when the text looks like a mobile number typed without a country code (show the code choice). */
export function needsCountryCode(value: string): boolean {
  const text = value.trim();
  if (!text || text.includes("@")) return false;
  const number = normaliseNumber(text);
  return /^\d+$/.test(number) && !number.startsWith("00");
}

function withDial(rest: string, spaced: { dial: string; digits: string } | null): IdentityResult {
  if (spaced) {
    if (!MOBILE_DIGITS.test(spaced.digits)) return { ok: false, problem: "mobile" };
    return { ok: true, identity: { type: 1, mobile: formatMobile(spaced.dial, spaced.digits) } };
  }
  if (!/^\d+$/.test(rest)) return { ok: false, problem: "unreadable" };
  const dial = dialCodes.find((code) => rest.startsWith(code));
  if (!dial) return { ok: false, problem: "country" };
  const digits = rest.slice(dial.length);
  if (!MOBILE_DIGITS.test(digits)) return { ok: false, problem: "mobile" };
  return { ok: true, identity: { type: 1, mobile: formatMobile(dial, digits) } };
}

/**
 * Reads the field. `chosenDial` is the Country code choice, used only for a number without a code.
 * A code typed with a space after it (`+49 1701234567`) is taken as written, even when it is not in
 * the country list; without a space, the code must be one of the list.
 */
export function parseIdentity(value: unknown, chosenDial: unknown = defaultCountry.dial): IdentityResult {
  const text = typeof value === "string" ? value.trim().slice(0, MAX_LENGTH) : "";
  if (!text) return { ok: false, problem: "required" };
  if (text.includes("@")) {
    return EMAIL.test(text) ? { ok: true, identity: { type: 2, email: text } } : { ok: false, problem: "email" };
  }

  const spaced = /^(?:\+|00)\s*(\d{1,4})\s+([\d\s().-]+)$/.exec(text);
  const number = normaliseNumber(text);
  if (number.startsWith("+")) {
    const parsed = spaced ? { dial: spaced[1]!, digits: normaliseNumber(spaced[2]!) } : null;
    return withDial(number.slice(1), parsed);
  }
  if (number.startsWith("00")) {
    const parsed = spaced ? { dial: spaced[1]!, digits: normaliseNumber(spaced[2]!) } : null;
    return withDial(number.slice(2), parsed);
  }
  if (!/^\d+$/.test(number)) return { ok: false, problem: "unreadable" };
  const dial = typeof chosenDial === "string" ? chosenDial.replace(/\D/g, "").slice(0, 4) : "";
  if (!dial) return { ok: false, problem: "country" };
  if (!MOBILE_DIGITS.test(number)) return { ok: false, problem: "mobile" };
  return { ok: true, identity: { type: 1, mobile: formatMobile(dial, number) } };
}

/** The request body fields for login, google2fa-login and forgot-password. */
export const identityBody = (identity: Identity) =>
  identity.type === 2 ? { type: 2, email: identity.email } : { type: 1, mobile: identity.mobile };
