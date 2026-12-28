import { allOf, featureAccess, ownerOnly, pageAccess, UserType, type AccessRule, type Viewer } from "./access";

/*
 * Support tickets, SOS, notes, feedback, notifications and chat (inventory-admin-comms §4, §6–§8,
 * §11, §12): the server's route rules. The platform owner passes every rule; a sub admin needs
 * every key listed.
 */

/** routes/supportTicket/supportTicketRoutes.ts. */
export const supportAccess = {
  /** GET /support/list-ticket, /support/escalation-history and /support/export-ticket. */
  list: pageAccess.support,
  /** GET /support/chat-list (the old `/support-ticket/chat` page). */
  chat: featureAccess.supportTicketChat,
  /** POST /support/send-message. */
  send: allOf("admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_send_message"),
  /** DELETE /support/close-ticket. */
  close: allOf("admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_close"),
  /** POST /support/assign-ticket and GET /common/roles-list: the platform owner only. */
  assign: ownerOnly,
} as const satisfies Record<string, AccessRule>;

/**
 * routes/sos/sosRoutes.ts. POST /sos/response checks no key on the server; replies are offered
 * only to people who may open the SOS pages, like the old screen.
 */
export const sosAccess = {
  list: pageAccess.sos,
  reply: pageAccess.sos,
  export: pageAccess.sos,
} as const satisfies Record<string, AccessRule>;

/**
 * routes/note/noteRoutes.ts has no permission check; the old menu showed the admin team's notes to
 * everyone and the other writers' notes with `admin_employee_list_notes` (menu row 10b).
 */
export const notesAccess = {
  team: pageAccess.notes,
  others: featureAccess.notesOthers,
} as const satisfies Record<string, AccessRule>;

/** routes/feedback/feedback.route.ts. */
export const feedbackAccess = {
  list: pageAccess.feedback,
} as const satisfies Record<string, AccessRule>;

/**
 * POST /feedback/add-feedback accepts every account type except the platform owner: sub admins
 * here, the company owner, company staff and site management in their panels (C6).
 */
export function canGiveFeedback(viewer: Pick<Viewer, "userType">): boolean {
  return viewer.userType === UserType.SUB_ADMIN || [3, 4, 6].includes(viewer.userType);
}
