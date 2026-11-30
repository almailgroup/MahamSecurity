import type { ComplainPayload } from "@/actions/complainTypes";
import { ComplainPriority, ComplainReviewStatus, ComplainStatus } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { REVIEW_STATUS_VARIANTS } from "@/helpers/supportTicketHelper";

export const POST_APPROVAL_COMPLAIN_REVIEW_STATUSES = [
    ComplainReviewStatus.APPROVED,
    ComplainReviewStatus.ESCALATED,
];

export const hasComplainAssignment = (complain?: ComplainPayload | null) =>
    Boolean(
        complain?.assignToRoleId ||
            complain?.assignToSiteManagementId ||
            complain?.assignToSiteSupervisorId
    );

export const isCompanyComplainViewOnly = (complain?: ComplainPayload | null) => {
    if (!complain) return false;
    const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) return true;
    if (reviewStatus === ComplainReviewStatus.APPROVED) return true;
    if (reviewStatus === ComplainReviewStatus.ESCALATED && hasComplainAssignment(complain)) return true;
    return false;
};

export const canCompanyReplyToComplain = (complain?: ComplainPayload | null) =>
    !isCompanyComplainViewOnly(complain) &&
    (complain?.status ?? -1) !== ComplainStatus.RESOLVED &&
    (complain?.status ?? -1) !== ComplainStatus.CLOSED;

export const canShowComplainReplyButton = (
    complain: ComplainPayload | null | undefined,
    userType: number,
    permissions: string[]
) => {
    if (!complain) return false;
    if (complain.status === ComplainStatus.RESOLVED) return false;
    if (complain.status === ComplainStatus.CLOSED) return false;

    const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) return false;

    if (userType === UserType.COMPANY) {
        return canCompanyReplyToComplain(complain);
    }

    if (userType === UserType.COMPANY_ROLE) {
        const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        return (
            permissions.includes("complaint_reply") &&
            POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)
        );
    }

    if (userType === UserType.SITE_MANAGEMENT) {
        const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        return (
            complain.assignToSiteManagementId != null &&
            POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)
        );
    }

    if (userType === UserType.SITE_SUPERVISOR) {
        const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        return (
            complain.assignToSiteSupervisorId != null &&
            POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)
        );
    }

    return false;
};

export const canShowComplainApproveButton = (
    complain: ComplainPayload | null | undefined,
    _userType?: number
) => {
    if (!complain) return false;
    if (complain.canApprove !== undefined) return complain.canApprove;
    return false;
};

export const getComplainApproveModalMode = (
    complain: ComplainPayload | null | undefined
): "approve" | "reassign" => {
    const reviewStatus = complain?.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    return reviewStatus === ComplainReviewStatus.ESCALATED ? "reassign" : "approve";
};

/** @deprecated Use canShowComplainApproveButton — escalated assign uses the same green approve action as support tickets */
export const canShowComplainReassignButton = (
    complain: ComplainPayload | null | undefined,
    userType: number,
    permissions: string[]
) => canShowComplainApproveButton(complain, userType) && getComplainApproveModalMode(complain) === "reassign";

export const getComplainStatusLabelKey = (status: number): string => {
    const map: Record<number, string> = {
        [ComplainStatus.PENDING]: "complain.pending",
        [ComplainStatus.IN_PROGRESS]: "complain.in_progress",
        [ComplainStatus.RESOLVED]: "complain.resolved",
        [ComplainStatus.CLOSED]: "complain.closed",
    };
    return map[status] ?? "complain.unknown";
};

export const getComplainReviewStatusLabelKey = (reviewStatus: number): string => {
    const map: Record<number, string> = {
        [ComplainReviewStatus.PENDING_REVIEW]: "complain.pending",
        [ComplainReviewStatus.APPROVED]: "complain.approved",
        [ComplainReviewStatus.ESCALATED]: "complain.escalated",
    };
    return map[reviewStatus] ?? "complain.unknown";
};

/** Complain status badge variants */
export const COMPLAIN_STATUS_VARIANTS: Record<number, string> = {
    [ComplainStatus.PENDING]: "lightWarning",
    [ComplainStatus.IN_PROGRESS]: "lightSecondary",
    [ComplainStatus.RESOLVED]: "lightSuccess",
    [ComplainStatus.CLOSED]: "lightGray",
};

export const getComplainStatusVariant = (status: number): any =>
    COMPLAIN_STATUS_VARIANTS[status] ?? "light";

export const getComplainReviewStatusVariant = (reviewStatus: number): any =>
    REVIEW_STATUS_VARIANTS[reviewStatus] ?? "light";

export const getComplainPriorityLabelKey = (priority?: number | null): string => {
    const map: Record<number, string> = {
        [ComplainPriority.LOW]: "complain.priority_low",
        [ComplainPriority.MEDIUM]: "complain.priority_medium",
        [ComplainPriority.HIGH]: "complain.priority_high",
        [ComplainPriority.URGENT]: "complain.priority_urgent",
    };
    return map[Number(priority)] ?? "complain.priority_medium";
};

export const getComplainPriorityVariant = (priority?: number | null): any => {
    const num = Number(priority);
    if (num === ComplainPriority.LOW) return "lightSuccess";
    if (num === ComplainPriority.HIGH) return "lightOrange";
    if (num === ComplainPriority.URGENT) return "lightDanger";
    return "lightSecondary";
};

export const isComplainCreator = (
    complain: ComplainPayload | null | undefined,
    userId: string | undefined
) => {
    if (!complain || !userId) return false;
    const creatorId = complain.user?._id ?? (complain as { userId?: string }).userId;
    return String(creatorId) === String(userId);
};

export const canShowComplainDeleteButton = (
    complain: ComplainPayload | null | undefined,
    userType: number,
    userId: string | undefined
) => {
    if (!complain || !userId) return false;
    if (![UserType.GUARD, UserType.SITE_MANAGEMENT].includes(userType)) return false;
    if ((complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW) !== ComplainReviewStatus.PENDING_REVIEW) {
        return false;
    }
    if (complain.status === ComplainStatus.RESOLVED) return false;
    return isComplainCreator(complain, userId);
};

export const getComplainAssignedToLabel = (
    complain: ComplainPayload | null | undefined,
    pendingLabel = "Pending Review",
    companyLabel = "Company"
) => {
    if (!complain) return pendingLabel;
    if (complain.assignedTo?.trim()) return complain.assignedTo.trim();

    const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) {
        return complain.assignToRoleData?.roleName || pendingLabel;
    }

    if (POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)) {
        if (complain.assignToRoleData?.roleName) {
            const userNames = (complain.assignToUsersData ?? []).map((u) => u.name).filter(Boolean).join(", ");
            return userNames
                ? `${complain.assignToRoleData.roleName} (Role) - ${userNames}`
                : `${complain.assignToRoleData.roleName} (Role)`;
        }
        if (complain.assignToSiteSupervisorData?.name) {
            return `Site Supervisor: ${complain.assignToSiteSupervisorData.name}`;
        }
        if (complain.assignToSiteManagementData?.name) {
            return `Site Management: ${complain.assignToSiteManagementData.name}`;
        }
        if (reviewStatus === ComplainReviewStatus.ESCALATED) {
            return companyLabel;
        }
    }

    return "-";
};
