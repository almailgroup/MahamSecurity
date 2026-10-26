import { EmployeeActivationRequestPayload } from "@/actions/employeeActivationRequestAction";
import { UserType } from "@/actions/clientCommon";

export const AccountDeleteStatus = {
    PENDING: 1,
    APPROVED: 2,
    REJECTED: 3,
    ESCALATED: 4,
} as const;

export function isAccountDeleteCompanyVisibleSiteStatus(siteStatus?: number | null): boolean {
    return (
        siteStatus === AccountDeleteStatus.APPROVED ||
        siteStatus === AccountDeleteStatus.ESCALATED
    );
}

const isSiteSideUserType = (userType?: number) =>
    userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

const isCompanySideUserType = (userType?: number) =>
    userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

export function getAccountDeleteSiteActionTooltip(
    row: Pick<EmployeeActivationRequestPayload, "siteStatus" | "siteActionBy">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    if (row.siteStatus === AccountDeleteStatus.ESCALATED) {
        return t("employee_activation_request.escalated_to_company") || "Escalated to company";
    }

    const name = row.siteActionBy?.name?.trim();
    if (!name || !isSiteSideUserType(row.siteActionBy?.userType)) return null;

    if (row.siteStatus === AccountDeleteStatus.APPROVED) {
        return t("leave.approved_by_site", { name });
    }
    if (row.siteStatus === AccountDeleteStatus.REJECTED) {
        return t("leave.rejected_by_site", { name });
    }
    return null;
}

export function getAccountDeleteCompanyActionTooltip(
    row: Pick<EmployeeActivationRequestPayload, "companyStatus" | "companyActionBy">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const name = row.companyActionBy?.name?.trim();
    if (!name || !isCompanySideUserType(row.companyActionBy?.userType)) return null;

    if (row.companyStatus === AccountDeleteStatus.APPROVED) {
        return t("leave.approved_by_company", { name });
    }
    if (row.companyStatus === AccountDeleteStatus.REJECTED) {
        return t("leave.rejected_by_company", { name });
    }
    return null;
}
