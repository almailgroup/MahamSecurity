import type { MessageKey } from "@/i18n/types";

/**
 * The backend's password rules (8 to 20 characters with a small letter, a capital letter, a number
 * and a symbol), shown as a live checklist and checked again before sending.
 */
export const passwordRules = [
  { id: "length", labelKey: "password.rules.length", test: (value: string) => value.length >= 8 && value.length <= 20 },
  { id: "lower", labelKey: "password.rules.lower", test: (value: string) => /[a-z]/.test(value) },
  { id: "upper", labelKey: "password.rules.upper", test: (value: string) => /[A-Z]/.test(value) },
  { id: "digit", labelKey: "password.rules.digit", test: (value: string) => /\d/.test(value) },
  { id: "special", labelKey: "password.rules.special", test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const satisfies readonly { id: string; labelKey: MessageKey; test: (value: string) => boolean }[];

export type PasswordRuleId = (typeof passwordRules)[number]["id"];

export function checkPasswordRules(value: string): Record<PasswordRuleId, boolean> {
  return Object.fromEntries(passwordRules.map((rule) => [rule.id, rule.test(value)])) as Record<
    PasswordRuleId,
    boolean
  >;
}

export function meetsPasswordRules(value: string): boolean {
  return passwordRules.every((rule) => rule.test(value));
}
