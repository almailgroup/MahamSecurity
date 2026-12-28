import type { MessageKey } from "@/i18n/types";

import type { Viewer } from "./access";
import type { PanelName, PanelRule } from "./company-panel";

/*
 * Time and attendance in the Company panel (owner 3, staff 4) and the Site panel (site management 6),
 * batch C3: shifts, instructions, scheduling, availability, attendance, approvals, manual entries,
 * selfie requests and peer checks. The rules are the server's own (route + permission middleware in
 * backend/src/routes/...), so a button shows only when the server would accept the call.
 * company-panel.ts registers these pages and menu items; pages, buttons and Server Actions all
 * check `canTime` with the same keys.
 */

const allOf = (...permissions: string[]): PanelRule => ({ kind: "all", permissions });

/** What each part needs from a staff member's role. The owner and site management pass on their type. */
export const timeAccess = {
  shifts: allOf("shifting_list"),
  shiftAdd: allOf("shifting_list", "shifting_add"),
  /** PUT /shifting/update-shifting and PATCH /shifting/shifting-status. */
  shiftEdit: allOf("shifting_list", "shifting_update"),
  shiftDelete: allOf("shifting_list", "shifting_delete"),
  instructions: allOf("instruction_list"),
  instructionAdd: allOf("instruction_list", "instruction_add"),
  /** Owner only for now: the server looks staff edits up by the staff account's id (Backend changes needed). */
  instructionEdit: allOf("instruction_list", "instruction_update"),
  instructionDelete: allOf("instruction_list", "instruction_delete"),
  scheduling: allOf("scheduling_list"),
  scheduleAdd: allOf("scheduling_list", "scheduling_add"),
  /** Edit, change period and cancel: the server asks for `scheduling_update` on all three. */
  scheduleEdit: allOf("scheduling_list", "scheduling_update"),
  scheduleDelete: allOf("scheduling_list", "scheduling_delete"),
  availability: allOf("employee_availability_list"),
  attendance: allOf("attendance_list"),
  /** POST /attendance/manual/update and /manual/create. */
  attendanceEdit: allOf("attendance_list", "attendance_upsert_manual"),
  attendanceDelete: allOf("attendance_list", "attendance_delete"),
  approvals: allOf("attendance_approval_list"),
  approvalDecide: allOf("attendance_approval_list", "attendance_approval_add"),
  manualEntries: allOf("manual_entry_list"),
  /** The server lets `manual_entry_add` both file and approve manual entries. */
  manualDecide: allOf("manual_entry_list", "manual_entry_add"),
  /** Revoke a day-final penalty (approvals, manual entries, selfie requests). */
  penaltyReview: allOf("penalty_review"),
  selfies: allOf("missed_selfie_list"),
  selfieSend: allOf("missed_selfie_list", "missed_selfie_send"),
  /** POST /selfie-reminders/:id/review needs only `missed_selfie_list` on the server. */
  selfieReview: allOf("missed_selfie_list"),
  peerChecks: allOf("peer_verification_list"),
  peerPhoto: allOf("peer_verification_list", "peer_verification_view"),
  peerAssign: allOf("peer_verification_list", "peer_verification_add"),
  peerReassign: allOf("peer_verification_list", "peer_verification_update"),
  peerClose: allOf("peer_verification_list", "peer_verification_close"),
} as const satisfies Record<string, PanelRule>;

export type TimeKey = keyof typeof timeAccess;

/** The parts the Site panel may open (read only). Everything else is Company panel only. */
const SITE_VIEW: readonly TimeKey[] = ["shifts", "instructions", "scheduling", "attendance", "approvals", "manualEntries"];

/** Owner-only keys (the backend scope bug for staff, see `instructionEdit`). */
const OWNER_ONLY: readonly TimeKey[] = ["instructionEdit", "instructionDelete"];

/**
 * The one check for pages, buttons and Server Actions. Site management sees its own site's lists and
 * details and can change nothing here (as in the old portal).
 */
export function canTime(viewer: Viewer, key: TimeKey, panel: PanelName = "company"): boolean {
  const types = panel === "site" ? [6] : [3, 4];
  if (!types.includes(viewer.userType)) return false;
  if (panel === "site") return SITE_VIEW.includes(key);
  if (OWNER_ONLY.includes(key) && viewer.userType !== 3) return false;
  const rule: PanelRule = timeAccess[key];
  if (viewer.userType === 3) return true;
  return rule.kind === "all" ? rule.permissions.every((name) => viewer.permissions.includes(name)) : true;
}

/** Pages of this area (the path without the language). Details and edit pages live under them. */
export const timePages = {
  companyShifts: { panel: "company", path: "/company/shifts", titleKey: "time.pages.shifts", rule: timeAccess.shifts },
  companyInstructions: { panel: "company", path: "/company/instructions", titleKey: "time.pages.instructions", rule: timeAccess.instructions },
  companyScheduling: { panel: "company", path: "/company/scheduling", titleKey: "time.pages.scheduling", rule: timeAccess.scheduling },
  companyScheduleNew: { panel: "company", path: "/company/scheduling/new", titleKey: "time.pages.scheduleNew", rule: timeAccess.scheduleAdd },
  companyChangePeriod: { panel: "company", path: "/company/scheduling/change-period", titleKey: "time.pages.changePeriod", rule: timeAccess.scheduleEdit },
  companyAvailability: { panel: "company", path: "/company/availability", titleKey: "time.pages.availability", rule: timeAccess.availability },
  companyAttendance: { panel: "company", path: "/company/attendance", titleKey: "time.pages.attendance", rule: timeAccess.attendance },
  companyApprovals: { panel: "company", path: "/company/approvals", titleKey: "time.pages.approvals", rule: timeAccess.approvals },
  companyManualEntries: { panel: "company", path: "/company/manual-entries", titleKey: "time.pages.manualEntries", rule: timeAccess.manualEntries },
  companySelfies: { panel: "company", path: "/company/selfie-requests", titleKey: "time.pages.selfies", rule: timeAccess.selfies },
  companyPeerChecks: { panel: "company", path: "/company/peer-checks", titleKey: "time.pages.peerChecks", rule: timeAccess.peerChecks },
  siteShifts: { panel: "site", path: "/site/shifts", titleKey: "time.pages.shifts", rule: timeAccess.shifts },
  siteInstructions: { panel: "site", path: "/site/instructions", titleKey: "time.pages.instructions", rule: timeAccess.instructions },
  siteScheduling: { panel: "site", path: "/site/scheduling", titleKey: "time.pages.scheduling", rule: timeAccess.scheduling },
  siteAttendance: { panel: "site", path: "/site/attendance", titleKey: "time.pages.attendance", rule: timeAccess.attendance },
  siteApprovals: { panel: "site", path: "/site/approvals", titleKey: "time.pages.approvals", rule: timeAccess.approvals },
  siteManualEntries: { panel: "site", path: "/site/manual-entries", titleKey: "time.pages.manualEntries", rule: timeAccess.manualEntries },
} as const satisfies Record<string, { panel: PanelName; path: `/${string}`; titleKey: MessageKey; rule: PanelRule }>;

export type TimePageId = keyof typeof timePages;

/** Menu icons of this area (drawn by panel-nav.tsx). */
export type TimeIcon = "shifts" | "instructions" | "scheduling" | "availability" | "attendance" | "approvals" | "manualEntries" | "selfies" | "peerChecks";

type TimeMenuItem = { id: string; kind: "page"; page: TimePageId; labelKey: MessageKey; icon: TimeIcon; rule: PanelRule };

const item = (id: string, page: TimePageId, icon: TimeIcon, labelKey: MessageKey): TimeMenuItem => ({
  id,
  kind: "page",
  page,
  labelKey,
  icon,
  rule: timePages[page].rule,
});

/** Menu items, under the plan's headings: Daily work and Requests (Company), Scheduling and Attendance (Site). */
export const timeMenus = {
  companyDailyWork: [
    item("shifts", "companyShifts", "shifts", "time.menu.shifts"),
    item("instructions", "companyInstructions", "instructions", "time.menu.instructions"),
    item("scheduling", "companyScheduling", "scheduling", "time.menu.scheduling"),
    item("availability", "companyAvailability", "availability", "time.menu.availability"),
    item("attendance", "companyAttendance", "attendance", "time.menu.attendance"),
    item("approvals", "companyApprovals", "approvals", "time.menu.approvals"),
    item("manual-entries", "companyManualEntries", "manualEntries", "time.menu.manualEntries"),
  ],
  companyRequests: [
    item("selfie-requests", "companySelfies", "selfies", "time.menu.selfies"),
    item("peer-checks", "companyPeerChecks", "peerChecks", "time.menu.peerChecks"),
  ],
  siteScheduling: [
    item("shifts", "siteShifts", "shifts", "time.menu.shifts"),
    item("instructions", "siteInstructions", "instructions", "time.menu.instructions"),
    item("scheduling", "siteScheduling", "scheduling", "time.menu.scheduling"),
  ],
  siteAttendance: [
    item("attendance", "siteAttendance", "attendance", "time.menu.attendance"),
    item("approvals", "siteApprovals", "approvals", "time.menu.approvals"),
    item("manual-entries", "siteManualEntries", "manualEntries", "time.menu.manualEntries"),
  ],
} as const;

/** Plain names of this area's permission keys, for the "no access" page. */
export const timePermissionLabels: Record<string, MessageKey> = {
  shifting_list: "time.permissions.shifting_list",
  shifting_add: "time.permissions.shifting_add",
  shifting_update: "time.permissions.shifting_update",
  shifting_delete: "time.permissions.shifting_delete",
  instruction_list: "time.permissions.instruction_list",
  instruction_add: "time.permissions.instruction_add",
  instruction_update: "time.permissions.instruction_update",
  instruction_delete: "time.permissions.instruction_delete",
  scheduling_list: "time.permissions.scheduling_list",
  scheduling_add: "time.permissions.scheduling_add",
  scheduling_update: "time.permissions.scheduling_update",
  scheduling_delete: "time.permissions.scheduling_delete",
  employee_availability_list: "time.permissions.employee_availability_list",
  attendance_list: "time.permissions.attendance_list",
  attendance_upsert_manual: "time.permissions.attendance_upsert_manual",
  attendance_delete: "time.permissions.attendance_delete",
  attendance_approval_list: "time.permissions.attendance_approval_list",
  attendance_approval_add: "time.permissions.attendance_approval_add",
  manual_entry_list: "time.permissions.manual_entry_list",
  manual_entry_add: "time.permissions.manual_entry_add",
  penalty_review: "time.permissions.penalty_review",
  missed_selfie_list: "time.permissions.missed_selfie_list",
  missed_selfie_send: "time.permissions.missed_selfie_send",
  peer_verification_list: "time.permissions.peer_verification_list",
  peer_verification_view: "time.permissions.peer_verification_view",
  peer_verification_add: "time.permissions.peer_verification_add",
  peer_verification_update: "time.permissions.peer_verification_update",
  peer_verification_close: "time.permissions.peer_verification_close",
};
