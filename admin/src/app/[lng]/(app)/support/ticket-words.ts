import type { StatusTone } from "@/components/ui/status-badge";
import type { MessageKey } from "@/i18n/types";
import { ReviewStatus, TicketStatus, type Ticket } from "@/lib/support/tickets";

/** Status as words with a colour: waiting for a reply, replied, closed. */
export function statusWords(status: number): { key: MessageKey; tone: StatusTone } {
  if (status === TicketStatus.CLOSED) return { key: "support.status.closed", tone: "neutral" };
  if (status === TicketStatus.RESPONDED) return { key: "support.status.responded", tone: "info" };
  return { key: "support.status.open", tone: "pending" };
}

/** Who has the ticket now, in words. */
export function handlerWords(ticket: Pick<Ticket, "reviewStatus" | "assignedTo">, t: (key: MessageKey, values?: Record<string, string>) => string): string {
  if (ticket.reviewStatus === ReviewStatus.APPROVED) {
    return ticket.assignedTo ? t("support.handler.role", { role: ticket.assignedTo }) : t("support.handler.subAdmin");
  }
  if (ticket.reviewStatus === ReviewStatus.ESCALATED) return t("support.handler.escalated");
  return t("support.handler.notAssigned");
}

/** Company owner (3) or company staff (4). */
export function raisedByWords(userType: number): MessageKey {
  return userType === 4 ? "support.who.staffOne" : userType === 3 ? "support.who.ownerOne" : "support.who.otherOne";
}
