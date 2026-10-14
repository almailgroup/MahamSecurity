import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";

const isSiteUserType = (userType?: number) =>
    userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

const isCompanySideUserType = (userType?: number) =>
    userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

export function getApprovalActorStatus(
    row: Pick<
        AttendanceApprovalPayload,
        | "siteStatus"
        | "companyStatus"
        | "siteApprovedBy"
        | "companyApprovedBy"
        | "rejectedBy"
        | "rejectionActionType"
    >
) {
    let siteStatus =
        row.siteStatus ??
        (row.siteApprovedBy ? AttendanceApprovalStatus.APPROVED : AttendanceApprovalStatus.PENDING);
    let companyStatus =
        row.companyStatus ??
        (row.companyApprovedBy ? AttendanceApprovalStatus.APPROVED : AttendanceApprovalStatus.PENDING);

    if (row.siteStatus == null && row.rejectedBy && !row.siteApprovedBy) {
        siteStatus = AttendanceApprovalStatus.REJECTED;
    }

    return { siteStatus, companyStatus };
}

/** Company decision finalizes the request; pending until company acts. */
export function isCompanyApprovalPending(
    row: Pick<AttendanceApprovalPayload, "siteStatus" | "companyStatus" | "siteApprovedBy" | "companyApprovedBy" | "rejectedBy" | "rejectionActionType">
) {
    const { companyStatus } = getApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function canSiteActOnApproval(row: AttendanceApprovalPayload) {
    const { siteStatus, companyStatus } = getApprovalActorStatus(row);
    return (
        siteStatus === AttendanceApprovalStatus.PENDING &&
        companyStatus === AttendanceApprovalStatus.PENDING
    );
}

export function canCompanyActOnApproval(row: AttendanceApprovalPayload) {
    const { companyStatus } = getApprovalActorStatus(row);
    return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function canUserActOnApproval(row: AttendanceApprovalPayload, userType?: number) {
    // Site management: list + detail only (no approve / reject)
    if (userType === UserType.SITE_MANAGEMENT) {
        return false;
    }
    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
        return canCompanyActOnApproval(row);
    }
    return false;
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

export function getAttendanceSiteActionTooltip(
    row: Pick<
        AttendanceApprovalPayload,
        | "siteStatus"
        | "companyStatus"
        | "siteApprovedBy"
        | "rejectedBy"
        | "siteApprovedByUser"
        | "rejectedByUser"
    >,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const { siteStatus } = getApprovalActorStatus(row);

    if (siteStatus === AttendanceApprovalStatus.APPROVED) {
        const name = row.siteApprovedByUser?.name?.trim();
        if (name) return t("leave.approved_by_site", { name });
    }

    if (siteStatus === AttendanceApprovalStatus.REJECTED) {
        const name = row.rejectedByUser?.name?.trim();
        if (name && isSiteUserType(row.rejectedByUser?.userType)) {
            return t("leave.rejected_by_site", { name });
        }
    }

    return null;
}

export function getAttendanceCompanyActionTooltip(
    row: Pick<
        AttendanceApprovalPayload,
        | "siteStatus"
        | "companyStatus"
        | "companyApprovedBy"
        | "rejectedBy"
        | "companyApprovedByUser"
        | "rejectedByUser"
    >,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const { companyStatus } = getApprovalActorStatus(row);

    if (companyStatus === AttendanceApprovalStatus.APPROVED) {
        const name = row.companyApprovedByUser?.name?.trim();
        if (name) return t("leave.approved_by_company", { name });
    }

    if (companyStatus === AttendanceApprovalStatus.REJECTED) {
        const name = row.rejectedByUser?.name?.trim();
        if (name && isCompanySideUserType(row.rejectedByUser?.userType)) {
            return t("leave.rejected_by_company", { name });
        }
    }

    return null;
}
