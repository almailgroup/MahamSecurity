import type { ComplainPayload } from "@/actions/complainTypes";
import { ComplainReviewStatus, ComplainStatus } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";

export const POST_APPROVAL_COMPLAIN_REVIEW_STATUSES = [
    ComplainReviewStatus.APPROVED,
    ComplainReviewStatus.ESCALATED,
];

export const hasComplainAssignment = (complain?: ComplainPayload | null) =>
    Boolean(complain?.assignToRoleId || complain?.assignToSiteId);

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
    ![ComplainStatus.RESOLVED, ComplainStatus.CLOSED].includes(complain?.status ?? -1);

export const canShowComplainReplyButton = (
    complain: ComplainPayload | null | undefined,
    userType: number,
    permissions: string[]
) => {
    if (!complain) return false;
    if ([ComplainStatus.RESOLVED, ComplainStatus.CLOSED].includes(complain.status)) return false;

    if (userType === UserType.COMPANY) {
        return canCompanyReplyToComplain(complain);
    }

    if (userType === UserType.SUPERVISOR) {
        const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        return (
            permissions.includes("complaint_reply") &&
            POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)
        );
    }

    if (userType === UserType.SITES) {
        const reviewStatus = complain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        return (
            complain.assignToSiteId != null &&
            POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)
        );
    }

    return false;
};

export const canShowComplainApproveButton = (complain: ComplainPayload | null | undefined, userType: number) =>
    userType === UserType.COMPANY &&
    (complain?.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW) ===
        ComplainReviewStatus.PENDING_REVIEW &&
    ![ComplainStatus.RESOLVED, ComplainStatus.CLOSED].includes(complain?.status ?? ComplainStatus.IN_PROGRESS);

export const canShowComplainReassignButton = (
    complain: ComplainPayload | null | undefined,
    userType: number,
    permissions: string[]
) => {
    if (!complain || complain.reviewStatus !== ComplainReviewStatus.ESCALATED) return false;
    if (userType === UserType.COMPANY) return true;
    return userType === UserType.SUPERVISOR && permissions.includes("complaint_reply");
};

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
        [ComplainReviewStatus.PENDING_REVIEW]: "complain.pending_review",
        [ComplainReviewStatus.APPROVED]: "complain.approved",
        [ComplainReviewStatus.ESCALATED]: "complain.escalated",
    };
    return map[reviewStatus] ?? "complain.unknown";
};

export const getComplainStatusVariant = (status: number): any => {
    const map: Record<number, string> = {
        [ComplainStatus.PENDING]: "lightWarning",
        [ComplainStatus.IN_PROGRESS]: "lightPrimary",
        [ComplainStatus.RESOLVED]: "lightSuccess",
        [ComplainStatus.CLOSED]: "lightSuccess",
    };
    return map[status] ?? "light";
};

export const getComplainReviewStatusVariant = (reviewStatus: number): any => {
    const map: Record<number, string> = {
        [ComplainReviewStatus.PENDING_REVIEW]: "lightWarning",
        [ComplainReviewStatus.APPROVED]: "lightPrimary",
        [ComplainReviewStatus.ESCALATED]: "lightDanger",
    };
    return map[reviewStatus] ?? "light";
};
