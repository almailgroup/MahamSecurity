import "server-only";

import { localText } from "@/lib/ops/common";
import { toIncidentRoles } from "@/lib/ops/incidents";
import { toOptions, type Option } from "@/lib/time/model";
import { arr, idOf, obj } from "@/lib/time/read";

import { pageApi } from "../api/client";

/*
 * The small pickers of the operations pages. `isPermission=true` is sent only where the old portal
 * sends it (its dropdowns: incident site filter, task assignee pickers); elsewhere the list needs
 * its own permission and the picker is left out for staff without it.
 */

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label);

/** Employees (GET /gaurd/guard-list), active only. */
export async function loadGuardOptions(options: { permission?: boolean; activeSchedule?: boolean } = {}): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/gaurd/guard-list", {
    query: { page: 1, limit: 500, isActive: 1, isPermission: options.permission ? true : undefined, activeScheduleOnly: options.activeSchedule ? 1 : undefined },
  });
  return result.ok ? toOptions(result.data).sort(byLabel) : null;
}

/** Site supervisors (GET /site-supervisor/list), active only. */
export async function loadSupervisorOptions(): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/site-supervisor/list", { query: { page: 1, limit: 500, isActive: 1 } });
  return result.ok ? toOptions(result.data).sort(byLabel) : null;
}

/** Incident types that can be chosen now (GET /incident-types/active), named in the page language. */
export async function loadIncidentTypes(lang: string): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/incident-types/active");
  if (!result.ok) return null;
  return arr(result.data)
    .map((entry) => {
      const row = obj(entry);
      return { value: idOf(row), label: localText(row.title, lang) };
    })
    .filter((entry) => entry.value && entry.label)
    .sort(byLabel);
}

/** Roles that may handle incidents (GET /common/roles-list?module=incident-reports). */
export async function loadIncidentRoles(): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/common/roles-list", { query: { module: "incident-reports" } });
  return result.ok ? toIncidentRoles(result.data).map((role) => ({ value: role.id, label: role.name })) : null;
}
