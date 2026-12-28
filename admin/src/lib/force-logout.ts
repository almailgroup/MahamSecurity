import type { MessageKey } from "@/i18n/types";

/**
 * The backend's `forceLogout` socket event carries an English sentence (or, for one case, a raw
 * translation key). The sign-in page shows plain words in the person's language instead, so the
 * sentence is turned into a short code that travels in the address (`?reason=forced&why=role`).
 */
export const FORCED_REASONS = ["account", "role", "company", "credentials", "password", "deleted"] as const;

export type ForcedReason = (typeof FORCED_REASONS)[number];

const PATTERNS: [RegExp, ForcedReason][] = [
  [/role has been deactivated/i, "role"],
  [/company account has been deactivated/i, "company"],
  [/account has been deleted/i, "deleted"],
  [/credentials were updated/i, "credentials"],
  [/password has been changed|password_reset_by_admin/i, "password"],
  [/deactivated/i, "account"],
];

/** The code for a `forceLogout` reason, or null when it is not one the backend sends today. */
export function forcedReasonOf(reason: unknown): ForcedReason | null {
  if (typeof reason !== "string") return null;
  for (const [pattern, code] of PATTERNS) if (pattern.test(reason)) return code;
  return null;
}

export function isForcedReason(value: unknown): value is ForcedReason {
  return typeof value === "string" && (FORCED_REASONS as readonly string[]).includes(value);
}

export const FORCED_REASON_KEYS = {
  account: "welcome.forced.account",
  role: "welcome.forced.role",
  company: "welcome.forced.company",
  credentials: "welcome.forced.credentials",
  password: "welcome.forced.password",
  deleted: "welcome.forced.deleted",
} as const satisfies Record<ForcedReason, MessageKey>;
