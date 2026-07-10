export enum LeaveEditHistoryAction {
    LEAVE_EDITED = "LEAVE_EDITED",
}

export type LeaveEditHistoryUserRef = {
    user?: string | null;
    userType?: number | null;
    name?: string | null;
};

export type LeaveEditDateSnapshot = {
    date: string;
    durationType: number;
};

export type LeaveEditSnapshot = {
    leaveCode?: string | null;
    leaveName?: string | null;
    companyLeaveTypeId?: string | null;
    leaveType?: number | null;
    totalDays?: number;
    leaveDate?: LeaveEditDateSnapshot[];
    reason?: string | null;
    siteStatus?: number | null;
    companyStatus?: number | null;
};

export type LeaveEditHistoryEntry = {
    actionBy: LeaveEditHistoryUserRef;
    action: LeaveEditHistoryAction | string;
    before: LeaveEditSnapshot;
    after: LeaveEditSnapshot;
    resetCompanyApproval?: boolean;
    createdAt: string;
};
