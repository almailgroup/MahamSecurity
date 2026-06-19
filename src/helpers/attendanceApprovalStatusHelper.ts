import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";

export function getApprovalActorStatus(
    row: Pick<
        AttendanceApprovalPayload,
        | "siteStatus"
        | "companyStatus"
        | "siteApprovedBy"
        | "companyApprovedBy"
        | "status"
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

    if (row.siteStatus == null && row.status === AttendanceApprovalStatus.REJECTED) {
        if (!row.siteApprovedBy && companyStatus === AttendanceApprovalStatus.PENDING) {
            siteStatus = AttendanceApprovalStatus.REJECTED;
        }
    }

    if (row.companyStatus == null && row.status === AttendanceApprovalStatus.REJECTED) {
        if (row.rejectionActionType != null || row.rejectedBy) {
            companyStatus = AttendanceApprovalStatus.REJECTED;
        }
    }

    return { siteStatus, companyStatus };
}

export function getEffectiveApprovalStatus(
    row: Pick<
        AttendanceApprovalPayload,
        "status" | "effectiveStatus" | "siteStatus" | "companyStatus" | "siteApprovedBy" | "companyApprovedBy"
    >
) {
    if (row.effectiveStatus != null) return row.effectiveStatus;
    return resolveEffectiveApprovalStatus(getApprovalActorStatus(row));
}

/**
 * Final status until company acts: company decision wins once company has approved/rejected.
 * | Site      | Company   | Effective |
 * | Pending   | Pending   | Pending   |
 * | Approved  | Pending   | Approved  |
 * | Rejected  | Pending   | Rejected  |
 * | Pending   | Approved  | Approved  |
 * | Pending   | Rejected  | Rejected  |
 * | Approved  | Approved  | Approved  |
 * | Approved  | Rejected  | Rejected  |
 * | Rejected  | Approved  | Approved  |
 * | Rejected  | Rejected  | Rejected  |
 */
export function resolveEffectiveApprovalStatus(actor: {
    siteStatus: AttendanceApprovalStatus;
    companyStatus: AttendanceApprovalStatus;
}): AttendanceApprovalStatus {
    if (actor.companyStatus !== AttendanceApprovalStatus.PENDING) {
        return actor.companyStatus;
    }
    return actor.siteStatus;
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
