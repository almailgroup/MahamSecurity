export enum LeaveTypeV2Status {
    INACTIVE = 0,
    ACTIVE = 1,
}

export enum LeaveTypeV2LeaveType {
    UNPAID = 0,
    PAID = 1,
}

export const isLeaveTypeV2Active = (status: number | string | undefined | null): boolean =>
    Number(status) === LeaveTypeV2Status.ACTIVE;

export const isLeaveTypeV2Paid = (leaveType: number | string | undefined | null): boolean =>
    Number(leaveType) === LeaveTypeV2LeaveType.PAID;

export const parseLeaveTypeV2StatusFilter = (value: string): number | null => {
    if (value === "1" || value === "active") return LeaveTypeV2Status.ACTIVE;
    if (value === "0" || value === "inactive") return LeaveTypeV2Status.INACTIVE;
    return null;
};

export const parseLeaveTypeV2LeaveTypeFilter = (value: string): number | null => {
    if (value === "1" || value === "paid") return LeaveTypeV2LeaveType.PAID;
    if (value === "0" || value === "unpaid") return LeaveTypeV2LeaveType.UNPAID;
    return null;
};
