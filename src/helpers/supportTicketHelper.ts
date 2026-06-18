import type { TicketDetailsPayload } from "@/actions/supportTicketAction";

const POST_APPROVAL_REVIEW_STATUSES = [2, 4]; // APPROVED, ESCALATED
const PENDING_REVIEW_STATUS = 1;

export const getTicketAssignedToLabel = (ticket: TicketDetailsPayload, pendingLabel = "Pending Approval") => {
    if (ticket.reviewStatus === PENDING_REVIEW_STATUS) {
        return pendingLabel;
    }

    if (!ticket.reviewStatus || !POST_APPROVAL_REVIEW_STATUSES.includes(ticket.reviewStatus)) {
        return "-";
    }

    if (ticket.assignedTo) {
        return ticket.assignedTo;
    }

    if (ticket.assignToRoleData?.roleName) {
        return ticket.assignToRoleData.roleName;
    }

    if (ticket.assignToSiteData?.name) {
        return `Site: ${ticket.assignToSiteData.name}`;
    }

    return "-";
};

export const getTicketAssignmentNotesLabel = (ticket: TicketDetailsPayload) => {
    if (!ticket.assignmentNotes?.trim()) {
        return "-";
    }
    return ticket.assignmentNotes.trim();
};