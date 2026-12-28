import "server-only";

import { safeZone, ymdInZone } from "@/lib/companies/dates";
import { toOptions, toPenaltyOptions, toShift, type Option, type PenaltyOption, type Shift, type Workforce } from "@/lib/time/model";
import { str } from "@/lib/time/read";

import { pageApi } from "../api/client";
import { cleanHtml } from "../sanitize";
import type { SessionData } from "../session/types";
import { getServerSettings } from "../settings";

/*
 * What the time pages load besides their own list: the company's time zone and day, and the small
 * pickers (sites, people, shifts, instructions, penalty options). The pickers call the list
 * endpoints with `isPermission=true`, as the old portal's dropdowns do (SchedulingModal.tsx,
 * SchedulingList.tsx), so a staff member who may schedule can pick a site without `site_list`.
 */

const PICKER = { page: 1, limit: 500, isActive: 1, isPermission: true } as const;

/** The company's attendance time zone (from sign-in) and today's date there. */
export function companyClock(session: SessionData, now = new Date()): { zone: string; today: string } {
  const zone = safeZone(session.user.attendanceTimezone);
  return { zone, today: ymdInZone(now, zone) };
}

export function imageBase(): string {
  try {
    return getServerSettings().imageBaseUrl;
  } catch {
    return "";
  }
}

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label);

/**
 * Sites for a picker or filter. Scheduling's pickers send `isActive=1&isPermission=true`; the selfie
 * request filter sends only `isPermission=true`; the selfie send form and the peer check filter send
 * neither (as the old portal does), so those need `site_list`.
 */
export async function loadSiteOptions(options: { active?: boolean; permission?: boolean } = {}): Promise<Option[] | null> {
  const { active = true, permission = true } = options;
  const result = await pageApi<unknown>("/site/site-list", {
    query: { page: 1, limit: 500, isActive: active ? 1 : undefined, isPermission: permission ? true : undefined },
  });
  return result.ok ? toOptions(result.data).sort(byLabel) : null;
}

/** Employees (GET /gaurd/guard-list) or site supervisors (GET /site-supervisor/list), active only. */
export async function loadPeopleOptions(workforce: Workforce): Promise<Option[] | null> {
  const path = workforce === "supervisor" ? "/site-supervisor/list" : "/gaurd/guard-list";
  const result = await pageApi<unknown>(path, { query: PICKER });
  return result.ok ? toOptions(result.data).sort(byLabel) : null;
}

/** Active shifts, of one site when given (GET /shifting/shift-list). */
export async function loadShifts(siteId?: string): Promise<Shift[] | null> {
  const result = await pageApi<unknown>("/shifting/shift-list", { query: { ...PICKER, siteId: siteId || undefined } });
  return result.ok && Array.isArray(result.data) ? result.data.map(toShift) : null;
}

export type InstructionOption = { id: string; title: string; siteId: string; html: string };

/** Instructions, of one site when given (GET /instruction/get-instruction), with their text cleaned. */
export async function loadInstructionOptions(siteId?: string): Promise<InstructionOption[] | null> {
  const result = await pageApi<unknown>("/instruction/get-instruction", {
    query: { page: 1, limit: 500, isPermission: true, siteId: siteId || undefined },
  });
  if (!result.ok || !Array.isArray(result.data)) return null;
  return result.data.map((entry) => {
    const row = (entry ?? {}) as Record<string, unknown>;
    const site = (row.site ?? {}) as Record<string, unknown>;
    return { id: str(row._id), title: str(row.title), siteId: str(site._id ?? row.site), html: cleanHtml(str(row.description)) };
  });
}

/** Active penalty options with their amounts (GET /penalty-options/active), titles in the page language. */
export async function loadPenaltyOptions(lang: string): Promise<PenaltyOption[] | null> {
  const result = await pageApi<unknown>("/penalty-options/active");
  return result.ok ? toPenaltyOptions(result.data, lang) : null;
}
