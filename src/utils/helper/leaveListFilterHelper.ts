import { LeaveApprovalStatus, LeaveStatus } from "../enum";

const CANCELLED_FILTER = LeaveStatus.CANCELED;

export const parseOptionalLeaveStatusQuery = (value: unknown): number | undefined => {
  if (value == null || String(value).trim() === "") return undefined;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export const buildLeaveActorStatusMatch = (
  field: "siteStatus" | "companyStatus",
  filterValue: number
): Record<string, unknown> => {
  if (filterValue === CANCELLED_FILTER) {
    return { isCancelled: true };
  }

  const legacyByApproval: Partial<Record<number, number>> = {
    [LeaveApprovalStatus.PENDING]: LeaveStatus.PENDING,
    [LeaveApprovalStatus.APPROVED]: LeaveStatus.APPROVED,
    [LeaveApprovalStatus.REJECTED]: LeaveStatus.REJECTED,
  };

  const legacyStatus = legacyByApproval[filterValue];
  if (legacyStatus == null) {
    return { [field]: filterValue };
  }

  return {
    isCancelled: { $ne: true },
    $or: [
      { [field]: filterValue },
      { [field]: { $exists: false }, status: legacyStatus },
    ],
  };
};

export const applyLeaveListStatusFilters = (
  matchFilter: Record<string, unknown>,
  options: {
    status?: number;
    siteStatus?: number;
    companyStatus?: number;
  }
) => {
  const conditions: Record<string, unknown>[] = [];

  if (options.siteStatus != null) {
    conditions.push(buildLeaveActorStatusMatch("siteStatus", options.siteStatus));
  }
  if (options.companyStatus != null) {
    conditions.push(buildLeaveActorStatusMatch("companyStatus", options.companyStatus));
  }

  if (conditions.length === 1) {
    Object.assign(matchFilter, conditions[0]);
  } else if (conditions.length > 1) {
    const existingAnd = Array.isArray(matchFilter.$and) ? matchFilter.$and : [];
    matchFilter.$and = [...existingAnd, ...conditions];
  }

  if (options.status != null && options.siteStatus == null && options.companyStatus == null) {
    if (options.status === CANCELLED_FILTER) {
      matchFilter.isCancelled = true;
    } else {
      matchFilter.status = options.status;
    }
  }
};
