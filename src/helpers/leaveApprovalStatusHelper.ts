import { LeavePayload } from "@/actions/leaveAction";
import { AttendanceApprovalStatus, LeaveStatus, UserType } from "@/actions/clientCommon";
import { isLeaveWithinCancellationWindow } from "@/helpers/leaveCancellationDateHelper";

const isLeaveCancelledRow = (row: Pick<LeavePayload, "status" | "isCancelled">) =>
    Boolean(row.isCancelled) || row.status === LeaveStatus.CANCELLED;

export { isLeaveCancelledRow };

export function getLeaveCancelledBadgeLabel(t: (key: string) => string) {
    return t("leave.cancelled");
}

export function getLeaveCancelledBadgeVariant() {
    return "lightSecondary";
}

export function getLeaveCancelledByName(
    row: Pick<LeavePayload, "cancelledBy">
): string | null {
    const name = row.cancelledBy?.name?.trim();
    return name || null;
}

export function getLeaveCancelledByTooltip(
    row: Pick<LeavePayload, "isCancelled" | "status" | "cancelledBy" | "cancelledByType">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    if (!isLeaveCancelledRow(row)) return null;

    const name = getLeaveCancelledByName(row);
    if (name) {
        return t("leave.cancelled_by", { name });
    }

    return null;
}

export function getLeaveApprovalActorStatus(
    row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status">
) {
    if (row.siteStatus != null || row.companyStatus != null) {
        return {
            siteStatus: row.siteStatus ?? AttendanceApprovalStatus.PENDING,
            companyStatus: row.companyStatus ?? AttendanceApprovalStatus.PENDING,
        };
    }

    if (row.status === LeaveStatus.APPROVED) {
        return {
            siteStatus: AttendanceApprovalStatus.APPROVED,
            companyStatus: AttendanceApprovalStatus.APPROVED,
        };
    }
    if (row.status === LeaveStatus.REJECTED || row.status === LeaveStatus.CANCELLED) {
        return {
            siteStatus: AttendanceApprovalStatus.REJECTED,
            companyStatus: AttendanceApprovalStatus.REJECTED,
        };
    }

    return {
        siteStatus: AttendanceApprovalStatus.PENDING,
        companyStatus: AttendanceApprovalStatus.PENDING,
    };
}

export function isLeaveCompanyPending(row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled">) {
    if (isLeaveCancelledRow(row)) return false;
    const { companyStatus } = getLeaveApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function isLeaveFinalApproved(
    row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled">
) {
    if (isLeaveCancelledRow(row)) return false;
    const { companyStatus } = getLeaveApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.APPROVED;
}

export function canCancelLeave(
    row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled" | "leaveDate">,
    userType?: number,
    permissions: string[] = [],
    timezone?: string
) {
    if (isLeaveCancelledRow(row)) return false;

    const { companyStatus } = getLeaveApprovalActorStatus(row);
    if (companyStatus === AttendanceApprovalStatus.REJECTED) return false;

    if (!isLeaveWithinCancellationWindow(row.leaveDate, timezone)) return false;

    if (userType === UserType.GUARD) {
        return true;
    }

    if (userType === UserType.COMPANY) {
        return isLeaveFinalApproved(row);
    }

    if (userType === UserType.SUPERVISOR) {
        return (
            permissions.includes("leave_list") &&
            permissions.includes("leave_update") &&
            isLeaveFinalApproved(row)
        );
    }

    return false;
}

export function canSiteActOnLeave(row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled">) {
    if (isLeaveCancelledRow(row)) return false;
    const { siteStatus, companyStatus } = getLeaveApprovalActorStatus(row);
    return (
        siteStatus === AttendanceApprovalStatus.PENDING &&
        companyStatus === AttendanceApprovalStatus.PENDING
    );
}

export function canCompanyActOnLeave(row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled">) {
    if (isLeaveCancelledRow(row)) return false;
    const { companyStatus } = getLeaveApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function canUserActOnLeave(row: LeavePayload, userType?: number) {
    if (userType === UserType.SITES) {
        return canSiteActOnLeave(row);
    }
    if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
        return canCompanyActOnLeave(row);
    }
    return false;
}

export function getLeaveDisplayLabel(row: Pick<LeavePayload, "leaveCode" | "leaveName" | "leaveType">, t: (key: string) => string) {
    if (row.leaveCode) {
        return row.leaveName ? `${row.leaveName} (${row.leaveCode})` : row.leaveCode;
    }
    return t(`leave.types.${String(row.leaveType)}`) || "-";
}

export function getActorStatusLabel(status: number, t: (key: string) => string) {
    if (status === AttendanceApprovalStatus.APPROVED) return t("leave.approved");
    if (status === AttendanceApprovalStatus.REJECTED) return t("leave.rejected");
    return t("leave.pending");
}

export function getActorStatusVariant(status: number) {
    if (status === AttendanceApprovalStatus.APPROVED) return "lightSuccess";
    if (status === AttendanceApprovalStatus.REJECTED) return "lightDanger";
    return "lightWarning";
}

export function isLeaveAppliedOnBehalf(
    row: Pick<LeavePayload, "appliedByType" | "userId" | "appliedBy">
) {
    if (row.appliedByType === UserType.COMPANY || row.appliedByType === UserType.SUPERVISOR) {
        return true;
    }
    const guardUserId = row.userId?._id;
    const appliedById = row.appliedBy?._id;
    if (guardUserId && appliedById && String(appliedById) !== String(guardUserId)) {
        return true;
    }
    return false;
}

export function getAppliedByTypeLabel(
    appliedByType: number | undefined | null,
    t: (key: string) => string
): string {
    if (!appliedByType) return "-";
    const labels: Record<number, string> = {
        [UserType.COMPANY]: t("leave.applied_by_types.company"),
        [UserType.SUPERVISOR]: t("leave.applied_by_types.supervisor"),
        [UserType.GUARD]: t("leave.applied_by_types.guard"),
    };
    return labels[appliedByType] ?? "-";
}

export function getAppliedByName(row: Pick<LeavePayload, "appliedBy">): string {
    const name = row.appliedBy?.name?.trim();
    return name || "-";
}

export function getLeaveSiteApproverName(
    row: Pick<LeavePayload, "siteStatus" | "siteActionBy">
): string | null {
    if (
        row.siteActionBy?.userType === UserType.SITES &&
        row.siteActionBy?.name &&
        row.siteStatus !== AttendanceApprovalStatus.PENDING
    ) {
        return row.siteActionBy.name.trim();
    }
    return null;
}

export function getLeaveSiteActionTooltip(
    row: Pick<LeavePayload, "siteStatus" | "siteActionBy" | "isCancelled" | "status">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    if (isLeaveCancelledRow(row)) return null;

    const siteName = getLeaveSiteApproverName(row);
    if (!siteName) return null;

    if (row.siteStatus === AttendanceApprovalStatus.APPROVED) {
        return t("leave.approved_by_site", { name: siteName });
    }
    if (row.siteStatus === AttendanceApprovalStatus.REJECTED) {
        return t("leave.rejected_by_site", { name: siteName });
    }
    return null;
}

const isCompanySideUserType = (userType?: number) =>
    userType === UserType.COMPANY || userType === UserType.SUPERVISOR;

export function getLeaveCompanyApproverName(
    row: Pick<LeavePayload, "companyStatus" | "companyActionBy">
): string | null {
    if (
        isCompanySideUserType(row.companyActionBy?.userType) &&
        row.companyActionBy?.name &&
        row.companyStatus !== AttendanceApprovalStatus.PENDING
    ) {
        return row.companyActionBy.name.trim();
    }
    return null;
}

export function getLeaveCompanyActionTooltip(
    row: Pick<LeavePayload, "companyStatus" | "companyActionBy" | "isCancelled" | "status">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    if (isLeaveCancelledRow(row)) return null;

    const companyName = getLeaveCompanyApproverName(row);
    if (!companyName) return null;

    if (row.companyStatus === AttendanceApprovalStatus.APPROVED) {
        return t("leave.approved_by_company", { name: companyName });
    }
    if (row.companyStatus === AttendanceApprovalStatus.REJECTED) {
        return t("leave.rejected_by_company", { name: companyName });
    }
    return null;
}
