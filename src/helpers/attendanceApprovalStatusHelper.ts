import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";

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
    if (userType === UserType.SITES) {
        return canSiteActOnApproval(row);
    }
    if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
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
