/**
 * The bell's notifications in the Company and Site panels (inventory-company-ops §7.2): the kinds
 * a company owner, staff member or site management receives, and the panel page each one opens.
 * The old portal opened a small window and never navigated; here a click opens the matching page
 * when the panel has one (the caller checks that the person may open it).
 */
import type { PanelName } from "@/config/company-panel";

/** Kind word (under `companyComms.notifications.kinds`) and the panel page (path after /company or /site). */
type Kind = { word: string; page: string | null; detail?: "ticket" | "sos" };

const group = (types: number[], kind: Kind): [number, Kind][] => types.map((type) => [type, kind]);

/** NotificationType (backend utils/enum.ts) by group. */
const KINDS = new Map<number, Kind>([
  ...group([1], { word: "sos", page: "sos", detail: "sos" }),
  ...group([18], { word: "sosReply", page: "sos", detail: "sos" }),
  ...group([2, 3, 26, 45, 46], { word: "task", page: "tasks" }),
  ...group([4, 5, 6, 13, 35, 70, 74], { word: "leave", page: "leave" }),
  ...group([7], { word: "schedule", page: "scheduling" }),
  ...group([8, 9, 14, 16, 17, 40, 41], { word: "complaint", page: "complaints" }),
  ...group([10], { word: "ticketNew", page: "support", detail: "ticket" }),
  ...group([11], { word: "ticketReply", page: "support", detail: "ticket" }),
  ...group([12], { word: "ticketClosed", page: "support", detail: "ticket" }),
  ...group([27], { word: "ticketAssigned", page: "support", detail: "ticket" }),
  ...group([28], { word: "ticketEscalated", page: "support", detail: "ticket" }),
  ...group([29], { word: "ticketReminder", page: "support", detail: "ticket" }),
  ...group([15, 58, 72, 73], { word: "selfie", page: "selfie-requests" }),
  ...group([19, 20, 21, 22], { word: "profile", page: "profile-requests" }),
  ...group([23, 24, 42, 71], { word: "approval", page: "approvals" }),
  ...group([25, 33, 34, 52, 53, 54], { word: "incident", page: "incidents" }),
  ...group([30, 31, 32], { word: "manualEntry", page: "manual-entries" }),
  ...group([36, 43, 44, 60], { word: "penalty", page: "penalties" }),
  ...group([37, 38, 39, 69], { word: "deleteRequest", page: "delete-requests" }),
  ...group([47], { word: "announcement", page: "announcements" }),
  ...group([48], { word: "broadcast", page: null }),
  ...group([49], { word: "policy", page: "policies" }),
  ...group([50, 51], { word: "document", page: "employees" }),
  ...group([55, 56, 57], { word: "peerCheck", page: "peer-checks" }),
  ...group([61, 62, 63, 64, 65, 66, 67, 68], { word: "delivery", page: "deliveries" }),
]);

/** The dictionary word of a kind ("generic" for kinds this list does not know). */
export function companyKindWord(type: number): string {
  return KINDS.get(type)?.word ?? "generic";
}

/** The panel path a notification would open, before checking that the page exists and the person may open it. */
export function companyTargetPath(
  notification: { type: number; ticketId: string; sosId: string },
  panel: PanelName,
): `/${string}` | null {
  const kind = KINDS.get(notification.type);
  if (!kind?.page) return null;
  const base = `/${panel}/${kind.page}` as const;
  if (kind.detail === "ticket" && /^[a-f0-9]{24}$/i.test(notification.ticketId)) return `${base}/${notification.ticketId}`;
  if (kind.detail === "sos" && /^[a-f0-9]{24}$/i.test(notification.sosId)) return `${base}/${notification.sosId}`;
  return base;
}
