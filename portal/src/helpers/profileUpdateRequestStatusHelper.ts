import { ActionByUser, ProfileUpdateRequestPayload } from "@/actions/profileUpdateRequestAction";
import { UserType } from "@/actions/clientCommon";

const ProfileUpdateStatus = {
    PENDING: 0,
    APPROVED: 1,
    REJECTED: 2,
    ESCALATED: 3,
} as const;

const isSiteSideUserType = (userType?: number) =>
    userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

const isCompanySideUserType = (userType?: number) =>
    userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

const resolveActionByUser = (
    value?: ActionByUser | string | null
): ActionByUser | null => {
    if (!value || typeof value === "string") return null;
    return value;
};

export function getProfileUpdateSiteActionTooltip(
    row: Pick<ProfileUpdateRequestPayload, "siteStatus" | "siteActionBy">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const actor = resolveActionByUser(row.siteActionBy);
    const name = actor?.name?.trim();
    if (!name || !isSiteSideUserType(actor?.userType)) return null;

    if (row.siteStatus === ProfileUpdateStatus.APPROVED) {
        return t("leave.approved_by_site", { name });
    }
    if (row.siteStatus === ProfileUpdateStatus.REJECTED) {
        return t("leave.rejected_by_site", { name });
    }
    return null;
}

export function getProfileUpdateCompanyActionTooltip(
    row: Pick<ProfileUpdateRequestPayload, "companyStatus" | "companyApprovedBy">,
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const actor = resolveActionByUser(row.companyApprovedBy);
    const name = actor?.name?.trim();
    if (!name || !isCompanySideUserType(actor?.userType)) return null;

    if (row.companyStatus === ProfileUpdateStatus.APPROVED) {
        return t("leave.approved_by_company", { name });
    }
    if (row.companyStatus === ProfileUpdateStatus.REJECTED) {
        return t("leave.rejected_by_company", { name });
    }
    return null;
}
