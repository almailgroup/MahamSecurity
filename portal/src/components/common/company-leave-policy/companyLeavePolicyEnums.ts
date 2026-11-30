export enum CompanyLeaveTypeStatus {
    INACTIVE = 0,
    ACTIVE = 1,
}

export enum CompanyLeavePaidType {
    UNPAID = 0,
    PAID = 1,
}

export enum CompanyLeaveYearType {
    CALENDAR = 1,
    FINANCIAL = 2,
    ANNIVERSARY = 3,
}

export const isCompanyLeaveYearType = (value: unknown): value is CompanyLeaveYearType => {
    const asNumber = typeof value === "number" ? value : Number(value);
    if (Number.isNaN(asNumber)) {
        return false;
    }
    return (
        asNumber === CompanyLeaveYearType.CALENDAR ||
        asNumber === CompanyLeaveYearType.FINANCIAL ||
        asNumber === CompanyLeaveYearType.ANNIVERSARY
    );
};

export const normalizeCompanyLeaveYearType = (value: unknown): CompanyLeaveYearType | undefined => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    const asNumber = typeof value === "number" ? value : Number(value);
    return isCompanyLeaveYearType(asNumber) ? (asNumber as CompanyLeaveYearType) : undefined;
};

export enum LeavePolicyApplicableFor {
    GUARD = 1,
    SITE = 2,
    BOTH = 3,
}

export const normalizeLeavePolicyApplicableFor = (value: unknown): LeavePolicyApplicableFor | undefined => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }
    const asNumber = typeof value === "number" ? value : Number(value);
    return asNumber === LeavePolicyApplicableFor.GUARD ||
        asNumber === LeavePolicyApplicableFor.SITE ||
        asNumber === LeavePolicyApplicableFor.BOTH
        ? (asNumber as LeavePolicyApplicableFor)
        : undefined;
};

export const getLeavePolicyApplicableForLabel = (
    value: unknown,
    t: (key: string) => string
): string => {
    switch (normalizeLeavePolicyApplicableFor(value) ?? LeavePolicyApplicableFor.GUARD) {
        case LeavePolicyApplicableFor.SITE:
            return t("leavePolicy1.applicable_for_site");
        case LeavePolicyApplicableFor.BOTH:
            return t("leavePolicy1.applicable_for_both");
        default:
            return t("leavePolicy1.applicable_for_guard");
    }
};

export const parseCompanyLeaveYearTypeFilter = (value: string): CompanyLeaveYearType | null =>
    normalizeCompanyLeaveYearType(value) ?? null;

export const isCompanyLeaveTypeActive = (status: number | string | undefined | null): boolean =>
    Number(status) === CompanyLeaveTypeStatus.ACTIVE;

export const isCompanyLeavePaid = (leaveType: number | string | undefined | null): boolean =>
    Number(leaveType) === CompanyLeavePaidType.PAID;

export const parseCompanyLeaveTypeStatusFilter = (value: string): number | null => {
    if (value === "1" || value === "active") return CompanyLeaveTypeStatus.ACTIVE;
    if (value === "0" || value === "inactive") return CompanyLeaveTypeStatus.INACTIVE;
    return null;
};

export const parseCompanyLeavePaidTypeFilter = (value: string): number | null => {
    if (value === "1" || value === "paid") return CompanyLeavePaidType.PAID;
    if (value === "0" || value === "unpaid") return CompanyLeavePaidType.UNPAID;
    return null;
};
