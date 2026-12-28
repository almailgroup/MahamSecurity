import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { meetsPasswordRules } from "@/lib/password-rules";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

/*
 * Sub admins (inventory §6.1). The backend (routes/role/roleRoutes.ts, roleController.ts,
 * roleValidator.ts):
 * - GET /role/get-sub-admin?page&limit&search&isActive → users with `roleId: { _id, roleName }`, paging `meta`;
 * - POST /role/add-sub-admin { roleId, email, password, name, mobile };
 * - PUT /role/update-sub-admin { id, roleId, email, name, mobile };
 * - PATCH /role/update-sub-admin-status?id= (flips on/off) · DELETE /role/delete-sub-admin?id=.
 * A missing `roleId` makes the server create a new EMPTY role and give it to the person, so the app
 * always sends the chosen (or current) role.
 */

export type SubAdminRow = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  active: boolean;
  roleId: string;
  roleName: string;
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const id = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

export function toSubAdminRow(raw: unknown): SubAdminRow | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const userId = id(row._id);
  if (!userId) return null;
  const role = row.roleId;
  const roleRecord = typeof role === "object" && role !== null ? (role as Record<string, unknown>) : null;
  return {
    id: userId,
    name: text(row.name),
    email: text(row.email),
    mobile: text(row.mobile),
    active: Number(row.isActive) === 1,
    roleId: roleRecord ? id(roleRecord._id) : id(role),
    roleName: roleRecord ? text(roleRecord.roleName) : "",
  };
}

export function toSubAdminRows(data: unknown): SubAdminRow[] {
  return Array.isArray(data) ? data.map(toSubAdminRow).filter((row): row is SubAdminRow => row !== null) : [];
}

/** Status filter in the address → the server's `isActive` (1 on, 2 off). */
export const subAdminStatusFilters = { active: 1, off: 2 } as const;
export type SubAdminStatusFilter = keyof typeof subAdminStatusFilters;

export function readStatusFilter(value: string): SubAdminStatusFilter | "" {
  return value === "active" || value === "off" ? value : "";
}

/* ---------------------------------------------------------------------------------------------- */
/* The form: the server's limits (subAdminRoleValidator, updatedsubAdminRoleValidator)            */
/* ---------------------------------------------------------------------------------------------- */

/** Letters of any language, spaces and hyphens, with at least one letter, not starting with a hyphen (PERSON_NAME_PATTERN). */
export const PERSON_NAME_PATTERN = /^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;
export const NAME_MIN = 2;
export const NAME_MAX = 50;
/** The server counts the whole stored text, `+965 50001234`. */
export const MOBILE_MIN = 8;
export const MOBILE_MAX = 20;

const message = (key: MessageKey) => ({ error: key });

/** `+965 50001234` from the two fields, or null when it breaks the server's length limits. */
export function storedMobile(dial: string, digits: string): string | null {
  const value = formatMobile(dial, digits);
  return value.length >= MOBILE_MIN && value.length <= MOBILE_MAX ? value : null;
}

const base = {
  name: z
    .string()
    .trim()
    .min(1, message("subAdmins.errors.nameRequired"))
    .min(NAME_MIN, message("subAdmins.errors.nameLength"))
    .max(NAME_MAX, message("subAdmins.errors.nameLength"))
    .regex(PERSON_NAME_PATTERN, message("subAdmins.errors.nameLetters")),
  email: z
    .string()
    .trim()
    .min(1, message("subAdmins.errors.emailRequired"))
    .pipe(z.email(message("subAdmins.errors.emailInvalid"))),
  dial: z.string().regex(/^\d{1,4}$/, message("subAdmins.errors.countryRequired")),
  mobile: z
    .string()
    .transform(digitsOnly)
    .pipe(
      z
        .string()
        .min(1, message("subAdmins.errors.mobileRequired"))
        .regex(MOBILE_DIGITS, message("subAdmins.errors.mobileInvalid")),
    ),
  roleId: z.string().regex(/^[a-f0-9]{24}$/i, message("subAdmins.errors.roleRequired")),
};

const mobileFits = (values: { dial: string; mobile: string }) =>
  !MOBILE_DIGITS.test(values.mobile) || storedMobile(values.dial, values.mobile) !== null;

export const addSubAdminSchema = z
  .object({
    ...base,
    password: z
      .string()
      .min(1, message("subAdmins.errors.passwordRequired"))
      .refine((value) => value === "" || meetsPasswordRules(value), message("subAdmins.errors.passwordRules")),
  })
  .refine(mobileFits, { ...message("subAdmins.errors.mobileLength"), path: ["mobile"] });

export const editSubAdminSchema = z
  .object(base)
  .refine(mobileFits, { ...message("subAdmins.errors.mobileLength"), path: ["mobile"] });

export type AddSubAdminValues = z.infer<typeof addSubAdminSchema>;
export type EditSubAdminValues = z.infer<typeof editSubAdminSchema>;
