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
