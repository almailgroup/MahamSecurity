/**
 * Policies in the Company and Site panels (batch C8b, docs/company-web/inventory-company-ops.md
 * §4.4 and docs/admin-web/inventory-admin-comms.md §5). The list, form and actions are the Admin's
 * (lib/content/posts.ts); these are the company's differences, as pure helpers:
 * - its own staff roles to send to (GET /role/role-templates answers a company with its own roles);
 * - which of those roles a saved policy goes to (the list gives names, the ids are exact);
 * - the "New" mark of the reading list (the server records no reads, so it is kept per browser);
 * - the server's English refusals when a template is used twice.
 */
import type { Viewer } from "@/config/access";
import { canOps } from "@/config/company-ops";
import type { PanelName } from "@/config/company-panel";
import { ALL_ROLES, roleCodesFromList, type RoleChoice } from "@/lib/content/audience";

/**
 * What the viewer may do with the company's own policies: the same answer for the pages, the
 * buttons and the Server Actions. Everything is under the management view, as in the old portal
 * (its buttons sit on that list); site management only reads.
 */
export type PolicyRights = { manage: boolean; list: boolean; add: boolean; edit: boolean; remove: boolean; status: boolean };

export function policyRights(viewer: Viewer, panel: PanelName): PolicyRights {
  const manage = panel === "company" && canOps(viewer, "policies", "company");
  const also = (key: "policyList" | "policyAdd" | "policyEdit" | "policyDelete" | "policyStatus") => manage && canOps(viewer, key, "company");
  return { manage, list: also("policyList"), add: also("policyAdd"), edit: also("policyEdit"), remove: also("policyDelete"), status: also("policyStatus") };
}

/** A role to tick: its code is what the server matches (the template code, or the role's name). */
export type CompanyRole = RoleChoice & { id: string };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * GET /role/role-templates for a company account (getRoleTemplates): the company's own active
 * roles `{ _id, roleName, roleCode }` (`roleCode` is null for roles made by hand), or, when it has
 * none, the Admin's templates `{ _id, roleCode, defaultName, roleName }`. The old portal sends
 * `roleCode || roleName`; the server matches a company role by either.
 */
export function readCompanyRoles(data: unknown): CompanyRole[] {
  if (!Array.isArray(data)) return [];
  const out: CompanyRole[] = [];
  for (const row of data) {
    if (typeof row !== "object" || row === null) continue;
    const record = row as Record<string, unknown>;
    const name = text(record.roleName) || text(record.defaultName);
    const code = text(record.roleCode) || name;
    if (!code || out.some((entry) => entry.code === code)) continue;
    if (record.status !== undefined && Number(record.status) !== 1) continue;
    out.push({ id: text(record._id), code, name: name || code, active: true });
  }
  return out;
}

/**
 * The ticks of a saved policy in the edit form. The list answer swaps codes for the Admin's
 * template names, so the role ids the server resolved are used first; names are the fallback.
 */
export function policyRoleCodes(roles: string[], roleIds: string[], choices: CompanyRole[]): string[] {
  if (roles.some((role) => role.trim().toLowerCase() === ALL_ROLES)) return [ALL_ROLES];
  const byId: string[] = [];
  for (const choice of choices) if (roleIds.includes(choice.id) && !byId.includes(choice.code)) byId.push(choice.code);
  return byId.length > 0 ? byId : roleCodesFromList(roles, choices);
}

/* ---------------------------------------------------------------------------------------------- */
/* "New" in the reading list                                                                      */
/* ---------------------------------------------------------------------------------------------- */

/** A policy is "New" for this many days after it was sent or last changed, until it is opened. */
export const NEW_DAYS = 30;
const DAY_MS = 86_400_000;
/** How many opened policies a browser remembers per account. */
const SEEN_MAX = 300;

/** The version a reader saw: the last change, else the time it was sent. */
export const policyVersion = (row: { createdAt: string; updatedAt: string }) => row.updatedAt || row.createdAt;

/** Sent or changed in the last NEW_DAYS days (worked out on the server, where the time is known). */
export function isRecent(row: { createdAt: string; updatedAt: string }, now: number = Date.now()): boolean {
  const at = Date.parse(policyVersion(row));
  return Number.isFinite(at) && now - at <= NEW_DAYS * DAY_MS;
}

/** The browser's record of opened policies: `{ [id]: version }`. Anything unreadable is empty. */
export function readSeen(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return {};
  }
}

/** The record after opening a policy (the oldest entries go first when it is full). */
export function withSeen(raw: string | null | undefined, id: string, version: string): string {
  const seen = readSeen(raw);
  delete seen[id];
  seen[id] = version;
  const entries = Object.entries(seen);
  return JSON.stringify(Object.fromEntries(entries.slice(Math.max(0, entries.length - SEEN_MAX))));
}

/** "New": recent, and not opened in this browser since it last changed. */
export function isUnread(row: { id: string; createdAt: string; updatedAt: string; recent: boolean }, seen: Record<string, string>): boolean {
  return row.recent && seen[row.id] !== policyVersion(row);
}

/** Where a browser keeps one account's opened policies (the account id is not a secret). */
export const seenStorageKey = (userId: string) => `maham.policies.read.${userId}`;

/* ---------------------------------------------------------------------------------------------- */
/* The server's refusals                                                                          */
/* ---------------------------------------------------------------------------------------------- */

export type TemplateRefusal =
  | { key: "templateUsedAll" }
  | { key: "templateUsedSome" }
  | { key: "templateUsedRoles"; roles: string }
  | { key: "templateUsed" };

/**
 * addOrUpdatePolicy refuses a second policy from the same template for the same people with
 * English sentences (no translation key). Turns them into our words; anything else is null.
 */
export function templateRefusal(message: string): TemplateRefusal | null {
  const words = message.trim();
  if (!words.startsWith("This policy is already assigned")) return null;
  if (words === "This policy is already assigned to ALL roles.") return { key: "templateUsedAll" };
  if (words.startsWith("This policy is already assigned to specific roles")) return { key: "templateUsedSome" };
  const roles = /^This policy is already assigned to role\(s\):\s*(.+)$/.exec(words)?.[1]?.trim();
  if (roles) return { key: "templateUsedRoles", roles };
  return { key: "templateUsed" };
}
