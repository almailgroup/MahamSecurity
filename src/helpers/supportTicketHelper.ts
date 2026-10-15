import type { TicketDetailsPayload } from "@/actions/supportTicketAction";
import { UserType } from "@/actions/clientCommon";

const POST_APPROVAL_REVIEW_STATUSES = [1, 2]; // APPROVED, ESCALATED
export const PENDING_REVIEW_STATUS = 0;

export const canShowSupportTicketChat = (
    ticket: TicketDetailsPayload | null | undefined,
    viewerUserType?: number
) => {
    if (!ticket) return false;

    if (viewerUserType === UserType.SITE_MANAGEMENT && ticket.userType === UserType.SITE_MANAGEMENT) {
        return true;
    }

    if (viewerUserType === UserType.COMPANY || viewerUserType === UserType.COMPANY_ROLE) {
        const reviewStatus = ticket.reviewStatus;
        if (reviewStatus === undefined || reviewStatus === null) return true;
        return reviewStatus !== PENDING_REVIEW_STATUS;
    }

    const reviewStatus = ticket.reviewStatus;
    if (reviewStatus === undefined || reviewStatus === null) return true;
    return reviewStatus !== PENDING_REVIEW_STATUS;
};

export const REVIEW_STATUS_LABELS: Record<number, string> = {
    0: "pending_review",
    1: "approved",
    2: "escalated",
};

/** Shared with complain module — review status badge variants */
export const REVIEW_STATUS_VARIANTS: Record<number, string> = {
    0: "lightWarning",
    1: "lightSuccess",
    2: "lightDanger",
};

/** Operational status badge variants (support ticket status values) */
export const TICKET_STATUS_VARIANTS: Record<number, string> = {
    0: "lightWarning",
    1: "lightSuccess",
    2: "lightDanger",
};

export const getTicketAssignedToLabel = (ticket: TicketDetailsPayload | null | undefined, pendingLabel =
 "Pending Approval",
    isAdminCompanyTicket = false
) => {
    if (!ticket) return pendingLabel;
    const reviewStatus = ticket.reviewStatus;

    // Admin portal: Company/Supervisor tickets default to Admin until assigned
    if (isAdminCompanyTicket) {
        if (reviewStatus === undefined || reviewStatus === null || reviewStatus === PENDING_REVIEW_STATUS) {
            return pendingLabel;
        }
        if (reviewStatus === 2) {
            return ticket.assignedTo || pendingLabel;
        }
    }

    // Treat missing/null reviewStatus as pending
    if (reviewStatus === undefined || reviewStatus === null || reviewStatus === PENDING_REVIEW_STATUS) {
        return ticket.assignToRoleData?.roleName || pendingLabel;
    }

    if (!POST_APPROVAL_REVIEW_STATUSES.includes(reviewStatus)) {
        return "-";
    }

    if (ticket.assignedTo) {
        return ticket.assignedTo;
    }

    if (ticket.assignToRoleData?.roleName) {
        return ticket.assignToRoleData.roleName;
    }

    if (ticket.assignToSiteSupervisorData?.name) {
        return `Site Supervisor: ${ticket.assignToSiteSupervisorData.name}`;
    }

    if (ticket.assignToSiteManagementData?.name) {
        return `Site Management: ${ticket.assignToSiteManagementData.name}`;
    }

    return "-";
};

export const getTicketAssignmentNotesLabel = (ticket: TicketDetailsPayload) => {
    if (!ticket.assignmentNotes?.trim()) {
        return "-";
    }
    return ticket.assignmentNotes.trim();
};