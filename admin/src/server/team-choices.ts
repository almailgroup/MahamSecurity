import "server-only";

import type { Translator } from "@/i18n/translate";
import { roleSummaryText } from "@/lib/team/role-summary-text";

import { loadAllRoles, loadPermissionGroups, loadRoleSummaries } from "./team";

/** A role to pick in the sub admin form, with one sentence about what it allows. */
export type RoleChoiceData = { id: string; name: string; active: boolean; summary: string };

/** Every role with its summary (on before off, then by name), or null when the roles could not be read. */
export async function loadRoleChoices(i18n: Pick<Translator, "t" | "intlLocale">): Promise<RoleChoiceData[] | null> {
  const [roles, groups] = await Promise.all([loadAllRoles(), loadPermissionGroups()]);
  if (!roles) return null;
  const summaries = await loadRoleSummaries(
    roles.map((role) => role.id),
    groups,
  );
  // Easy to scan: roles that are on first, each part in alphabetical order.
  const collator = new Intl.Collator(i18n.intlLocale, { sensitivity: "base", numeric: true });
  return roles
    .map((role) => ({
      id: role.id,
      name: role.name,
      active: role.active,
      summary: roleSummaryText(summaries[role.id] ?? null, i18n.t, i18n.intlLocale),
    }))
    .sort((a, b) => Number(b.active) - Number(a.active) || collator.compare(a.name, b.name));
}
