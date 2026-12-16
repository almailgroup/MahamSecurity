/**
 * The bell's notifications (inventory-admin-comms §12): rows of GET /notification/list and where
 * each kind leads. Kinds the Admin panel has no page for open nothing (the screen says so).
 */

/** NotificationType (backend utils/enum.ts), the ones an admin account receives. */
export const NotificationType = {
  SOS: 1,
  SOS_RESPONSE: 18,
  TICKET_CREATED: 10,
  TICKET_REPLY: 11,
  TICKET_CLOSED: 12,
  TICKET_ASSIGNED: 27,
  TICKET_ESCALATED: 28,
  TICKET_REMINDER: 29,
  DELETE_REQUEST: 37,
  DELETE_APPROVED: 38,
  DELETE_REJECTED: 39,
  DELETE_ESCALATED: 69,
  ANNOUNCEMENT: 47,
  BROADCAST: 48,
  POLICY: 49,
} as const;

/** Dictionary word for each kind (under `notifications.kinds`). */
export const kindWords: Record<number, string> = {
  1: "sos",
  18: "sosReply",
  10: "ticketNew",
  11: "ticketReply",
  12: "ticketClosed",
  27: "ticketAssigned",
  28: "ticketEscalated",
  29: "ticketReminder",
  37: "deleteRequest",
  38: "deleteApproved",
  39: "deleteRejected",
  69: "deleteEscalated",
  47: "announcement",
  48: "broadcast",
  49: "policy",
};

const SUPPORT_TYPES: readonly number[] = [10, 11, 12, 27, 28, 29];
const SOS_TYPES: readonly number[] = [1, 18];
const DELETE_TYPES: readonly number[] = [37, 38, 39, 69];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const idOf = (value: unknown) => (isRecord(value) ? str(value._id) : str(value));

export type AppNotification = {
  id: string;
  type: number;
  isRead: boolean;
  createdAt: string;
  sender: string;
  /** A title from the sender (broadcasts) or the ticket's subject. */
  title: string;
  /** The text: the broadcast in this language, or the server's message. */
  text: string;
  ticketId: string;
  sosId: string;
};

export function toNotification(value: unknown, lang: string): AppNotification | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  const type = Number(value.notificationType) || 0;
  const contents = isRecord(value.contents) ? value.contents : {};
  const local = isRecord(contents[lang]) ? (contents[lang] as Record<string, unknown>) : {};
  const english = isRecord(contents.en) ? contents.en : {};
  const ticket = isRecord(value.supportTicketDetails) ? value.supportTicketDetails : {};
  const sender = isRecord(value.sender) ? value.sender : {};
  return {
    id,
    type,
    isRead: value.isRead === true || value.isRead === 1,
    createdAt: str(value.createdAt),
    sender: str(sender.name).trim(),
    title: (str(local.title) || str(english.title) || str(ticket.subject)).trim(),
    text: (str(local.description) || str(english.description) || str(value.message)).trim(),
    ticketId: idOf(value.ticketId) || str(ticket._id),
    sosId: idOf(value.sosId) || (isRecord(value.sosDetails) ? str(value.sosDetails._id) : ""),
  };
}

export function toNotifications(value: unknown, lang: string): AppNotification[] {
  return (Array.isArray(value) ? value : []).map((entry) => toNotification(entry, lang)).filter((entry): entry is AppNotification => entry !== null);
}

/** The page a notification opens, with the page rule that guards it, or null when there is none. */
export type Target = { path: `/${string}`; page: "sos" | "support" | "deleteRequests" | "announcements" | "policies" };

export function targetOf(notification: Pick<AppNotification, "type" | "ticketId" | "sosId">): Target | null {
  const { type } = notification;
  if (SOS_TYPES.includes(type)) return notification.sosId ? { path: `/sos/${notification.sosId}`, page: "sos" } : { path: "/sos", page: "sos" };
  if (SUPPORT_TYPES.includes(type)) {
    return notification.ticketId ? { path: `/support/${notification.ticketId}`, page: "support" } : { path: "/support", page: "support" };
  }
  if (DELETE_TYPES.includes(type)) return { path: "/delete-requests", page: "deleteRequests" };
  if (type === NotificationType.ANNOUNCEMENT) return { path: "/announcements", page: "announcements" };
  if (type === NotificationType.POLICY) return { path: "/policies", page: "policies" };
  return null;
}
