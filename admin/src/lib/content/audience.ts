/**
 * "Who should get this?" — exactly the targeting the server supports for the platform owner and
 * sub admins (inventory Fact 12): one kind of account in every company. For companies, the owner
 * account and/or company roles (by role code). There is no company or person picker for admins.
 */

export const AUDIENCES = ["company", "site_management", "site_supervisor", "guard"] as const;

export type Audience = (typeof AUDIENCES)[number];

/** News, announcements and policies store the account type as a number (`targetType`). */
const USER_TYPES: Record<Audience, number> = { company: 3, site_management: 6, site_supervisor: 8, guard: 5 };

export function audienceUserType(audience: Audience): number {
  return USER_TYPES[audience];
}

export function audienceFromUserType(value: unknown): Audience | null {
  const number = Number(value);
  return AUDIENCES.find((audience) => USER_TYPES[audience] === number) ?? null;
}

/** Notifications and emails store it as a word; old rows say "site" for site supervisors. */
export function audienceFromWord(value: unknown): Audience | null {
  const word = String(value ?? "").trim().toLowerCase();
  if (word === "site") return "site_supervisor";
  return AUDIENCES.find((audience) => audience === word) ?? null;
}

export function isAudience(value: unknown): value is Audience {
  return typeof value === "string" && (AUDIENCES as readonly string[]).includes(value);
}

/** The role code news, announcements and policies use for "every company role, also new ones". */
export const ALL_ROLES = "all";

/** A company role template (GET /role/role-templates or GET /send-notification/roles). */
export type RoleChoice = { code: string; name: string; active: boolean };

export function readRoleChoices(data: unknown, nameField: "defaultName" | "roleName"): RoleChoice[] {
  if (!Array.isArray(data)) return [];
  const out: RoleChoice[] = [];
  for (const row of data) {
    if (typeof row !== "object" || row === null) continue;
    const record = row as Record<string, unknown>;
    const code = typeof record.roleCode === "string" ? record.roleCode.trim() : "";
    if (!code || out.some((entry) => entry.code === code)) continue;
    const name = typeof record[nameField] === "string" && record[nameField] ? String(record[nameField]) : code;
    out.push({ code, name, active: record.status === undefined || Number(record.status) === 1 });
  }
  return out;
}

/**
 * The list answers give role *names* in `roleCodes` (the server swaps each code for its template's
 * name). Back to codes for the edit form, like the old portal: by code first, then by name.
 */
export function roleCodesFromList(values: unknown, choices: RoleChoice[]): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  for (const value of values) {
    if (typeof value !== "string" || !value.trim()) continue;
    if (value.toLowerCase() === ALL_ROLES) return [ALL_ROLES];
    const match =
      choices.find((choice) => choice.code === value) ??
      choices.find((choice) => choice.name.toLowerCase() === value.toLowerCase());
    const code = match?.code ?? value;
    if (!out.includes(code)) out.push(code);
  }
  return out;
}

/** Role names for showing (the server already gives names; unknown codes stay as they are). */
export function roleNames(codes: string[], choices: RoleChoice[]): string[] {
  return codes.map((code) => choices.find((choice) => choice.code === code)?.name ?? code);
}

/**
 * What the person picked. `roles` holds codes; `[ALL_ROLES]` means every role. `people`: a
 * company's notification or email to chosen sites, site supervisors or employees (their ids).
 */
export type AudienceValue = { audience: Audience | ""; owner: boolean; roles: string[]; people?: string[] };

/** Who is sending: Admin (one kind of account in every company) or a company (its own people, C6). */
export type AudienceScope = "admin" | "company";

/** A company's notification or email names the sites, site supervisors or employees it goes to. */
export function companyPeopleMissing(value: AudienceValue): boolean {
  return value.audience !== "" && value.audience !== "company" && (value.people ?? []).length === 0;
}

/** A company audience needs the owners, a role, or both (the server's rule for admins). */
export function companyAudienceMissing(value: AudienceValue): boolean {
  return value.audience === "company" && !value.owner && value.roles.length === 0;
}
