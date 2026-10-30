import { LeavePayload } from "@/actions/leaveAction";
import { AttendanceApprovalStatus, LeaveStatus, UserType } from "@/actions/clientCommon";
import { isLeaveWithinCancellationWindow } from "@/helpers/leaveCancellationDateHelper";
import moment from "moment-timezone";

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

export function isLeaveFinalApproved(
    row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled">
) {
    if (isLeaveCancelledRow(row)) return false;
    const { companyStatus } = getLeaveApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.APPROVED;
}

export function canCancelLeave(
    row: Pick<
        LeavePayload,
        | "siteStatus"
        | "companyStatus"
        | "status"
        | "isCancelled"
        | "leaveDate"
        | "isPolicyChanged"
        | "userId"
        | "user"
    >,
    userType?: number,
    permissions: string[] = [],
    timezone?: string,
    currentUserId?: string
) {
    if (isLeaveCancelledRow(row)) return false;
    if (row.isPolicyChanged) return false;

    const { companyStatus } = getLeaveApprovalActorStatus(row);
    if (companyStatus === AttendanceApprovalStatus.REJECTED) return false;

    if (!isLeaveWithinCancellationWindow(row.leaveDate, timezone)) return false;

    // Employee / Site Supervisor may cancel only their own leave.
    if (userType === UserType.GUARD || userType === UserType.SITE_SUPERVISOR) {
        if (!currentUserId) return false;
        const subjectId = String(row.userId?._id || row.user?._id || "");
        return Boolean(subjectId) && subjectId === String(currentUserId);
    }

    if (userType === UserType.COMPANY) {
        return isLeaveFinalApproved(row);
    }

    if (userType === UserType.COMPANY_ROLE) {
        return (
            permissions.includes("leave_list") &&
            permissions.includes("leave_update") &&
            isLeaveFinalApproved(row)
        );
    }

    return false;
}

export function isLeaveCompanyVisibleSiteStatus(siteStatus?: number | null) {
    return (
        siteStatus === AttendanceApprovalStatus.APPROVED ||
        siteStatus === AttendanceApprovalStatus.REJECTED ||
        siteStatus === AttendanceApprovalStatus.ESCALATED
    );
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
    const { siteStatus, companyStatus } = getLeaveApprovalActorStatus(row);
    return (
        companyStatus === AttendanceApprovalStatus.PENDING &&
        isLeaveCompanyVisibleSiteStatus(siteStatus)
    );
}

export function canUserActOnLeave(row: LeavePayload, userType?: number) {
    // Site management: list + detail only (no approve/reject) — account-delete parity
    if (userType === UserType.SITE_MANAGEMENT) {
        return false;
    }
    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
        return canCompanyActOnLeave(row);
    }
    if (userType === UserType.SITE_SUPERVISOR) {
        return canSiteActOnLeave(row);
    }
    return false;
}

/** True when the earliest leave date is still in the future (guard edit window). */
export function isLeaveBeforeStartDate(
    leaveDates: Array<{ date: string | Date }> | undefined,
    timezone?: string
): boolean {
    if (!leaveDates?.length) return false;
    const zone = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const today = moment.tz(zone).startOf("day");
    const earliest = leaveDates.reduce((min, entry) => {
        const day = moment.tz(entry.date, zone).startOf("day");
        return day.isBefore(min) ? day : min;
    }, moment.tz(leaveDates[0].date, zone).startOf("day"));
    return today.isBefore(earliest, "day");
}

export function canAdminEditLeave(
    row: Pick<LeavePayload, "siteStatus" | "companyStatus" | "status" | "isCancelled" | "isSalaryReleased" | "isPolicyChanged">
) {
    if (isLeaveCancelledRow(row)) return false;
    if (row.isSalaryReleased) return false;
    if (row.isPolicyChanged) return false;
    const { companyStatus } = getLeaveApprovalActorStatus(row);
    // Site reject is not final — company can still edit while company is pending.
    if (companyStatus === AttendanceApprovalStatus.REJECTED) return false;
    return true;
}

export function canEditLeave(
    row: LeavePayload,
    userType?: number,
    timezone?: string,
    permissions: string[] = []
) {
    // Site management: list + detail only (no add/edit)
    if (userType === UserType.SITE_MANAGEMENT) {
        return false;
    }
    if (userType === UserType.COMPANY) {
        return canAdminEditLeave(row);
    }
    if (userType === UserType.COMPANY_ROLE) {
        return (
            permissions.includes("leave_list") &&
            permissions.includes("leave_update") &&
            canAdminEditLeave(row)
        );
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
    if (status === AttendanceApprovalStatus.ESCALATED) {
        return t("leave.escalated") || "Escalated";
    }
    return t("leave.pending");
}

export function getActorStatusVariant(status: number) {
    if (status === AttendanceApprovalStatus.APPROVED) return "lightSuccess";
    if (status === AttendanceApprovalStatus.REJECTED) return "lightDanger";
    if (status === AttendanceApprovalStatus.ESCALATED) return "lightPrimary";
    return "lightWarning";
}

export function getAppliedByTypeLabel(
    appliedByType: number | undefined | null,
    t: (key: string) => string
): string {
    if (!appliedByType) return "-";
    const labels: Record<number, string> = {
        [UserType.COMPANY]: t("leave.applied_by_types.company"),
        [UserType.COMPANY_ROLE]: t("leave.applied_by_types.COMPANY_ROLE"),
        [UserType.GUARD]: t("leave.applied_by_types.guard"),
        [UserType.SITE_MANAGEMENT]: t("leave.applied_by_types.site"),
        [UserType.SITE_SUPERVISOR]: t("scheduling.assignee_site_supervisor"),
    };
    return labels[appliedByType] ?? "-";
}

export function getAppliedByName(row: Pick<LeavePayload, "appliedBy">): string {
    const name = row.appliedBy?.name?.trim();
    return name || "-";
}

const isSiteSideUserType = (userType?: number) =>
    userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

export function getLeaveSiteApproverName(
    row: Pick<LeavePayload, "siteStatus" | "siteActionBy">
): string | null {
    if (
        isSiteSideUserType(row.siteActionBy?.userType) &&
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

    if (row.siteStatus === AttendanceApprovalStatus.ESCALATED) {
        return t("leave.escalated_to_company") || "Escalated to company";
    }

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
    userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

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
