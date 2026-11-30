import mongoose from "mongoose";
import { AttendanceApprovalStatus, UserType } from "../enum";

export type ApprovalActorStatuses = {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
  canSiteUpdate: boolean;
};

/** Site Supervisor attendance only needs company approval. */
export function isAttendanceSiteApprovalRequired(assigneeUserType?: number | null): boolean {
  return assigneeUserType !== UserType.SITE_SUPERVISOR;
}

export function isAttendanceCompanyVisibleSiteStatus(
  siteStatus?: AttendanceApprovalStatus | number | null
): boolean {
  return (
    siteStatus === AttendanceApprovalStatus.APPROVED ||
    siteStatus === AttendanceApprovalStatus.REJECTED ||
    siteStatus === AttendanceApprovalStatus.ESCALATED
  );
}

export function buildInitialAttendanceApprovalStatuses(
  assigneeUserType?: number | null,
  options?: { escalateToCompany?: boolean }
): {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
  escalatedAt?: Date;
} {
  if (!isAttendanceSiteApprovalRequired(assigneeUserType)) {
    return {
      siteStatus: AttendanceApprovalStatus.APPROVED,
      companyStatus: AttendanceApprovalStatus.PENDING,
    };
  }
  if (options?.escalateToCompany) {
    return {
      siteStatus: AttendanceApprovalStatus.ESCALATED,
      companyStatus: AttendanceApprovalStatus.PENDING,
      escalatedAt: new Date(),
    };
  }
  return {
    siteStatus: AttendanceApprovalStatus.PENDING,
    companyStatus: AttendanceApprovalStatus.PENDING,
  };
}

export function canSiteUpdateApproval(companyStatus: AttendanceApprovalStatus): boolean {
  return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function canSiteActOnApproval(meta: ApprovalActorStatuses): boolean {
  return (
    meta.siteStatus === AttendanceApprovalStatus.PENDING &&
    meta.companyStatus === AttendanceApprovalStatus.PENDING
  );
}

export function canCompanyActOnApproval(meta: ApprovalActorStatuses): boolean {
  return (
    meta.companyStatus === AttendanceApprovalStatus.PENDING &&
    isAttendanceCompanyVisibleSiteStatus(meta.siteStatus)
  );
}

export function hydrateApprovalActorStatuses(approval: {
  siteStatus?: AttendanceApprovalStatus | null;
  companyStatus?: AttendanceApprovalStatus | null;
  siteApprovedBy?: mongoose.Types.ObjectId | null;
  companyApprovedBy?: mongoose.Types.ObjectId | null;
  rejectedBy?: mongoose.Types.ObjectId | null;
  rejectionActionType?: number | null;
  /** @deprecated legacy rows only */
  status?: AttendanceApprovalStatus;
}): ApprovalActorStatuses {
  let siteStatus =
    approval.siteStatus != null
      ? approval.siteStatus
      : approval.siteApprovedBy
        ? AttendanceApprovalStatus.APPROVED
        : AttendanceApprovalStatus.PENDING;

  let companyStatus =
    approval.companyStatus != null
      ? approval.companyStatus
      : approval.companyApprovedBy
        ? AttendanceApprovalStatus.APPROVED
        : AttendanceApprovalStatus.PENDING;

  if (approval.siteStatus == null && approval.status === AttendanceApprovalStatus.REJECTED) {
    if (!approval.siteApprovedBy && companyStatus === AttendanceApprovalStatus.PENDING) {
      siteStatus = AttendanceApprovalStatus.REJECTED;
    }
  }

  if (approval.companyStatus == null && approval.status === AttendanceApprovalStatus.REJECTED) {
    if (approval.companyApprovedBy) {
      companyStatus = AttendanceApprovalStatus.APPROVED;
    } else if (!approval.siteApprovedBy && approval.rejectionActionType != null && approval.rejectedBy) {
      companyStatus = AttendanceApprovalStatus.REJECTED;
    }
  }

  return {
    siteStatus,
    companyStatus,
    canSiteUpdate: canSiteUpdateApproval(companyStatus),
  };
}

export function attachApprovalStatusMeta<T extends object>(approval: T) {
  const meta = hydrateApprovalActorStatuses(
    approval as Parameters<typeof hydrateApprovalActorStatuses>[0]
  );
  return {
    ...approval,
    siteStatus: meta.siteStatus,
    companyStatus: meta.companyStatus,
    canSiteUpdate: meta.canSiteUpdate,
  };
}

export function syncApprovalDocumentStatuses(
  approval: mongoose.HydratedDocument<{
    siteStatus?: AttendanceApprovalStatus | null;
    companyStatus?: AttendanceApprovalStatus | null;
    siteApprovedBy?: mongoose.Types.ObjectId | null;
    companyApprovedBy?: mongoose.Types.ObjectId | null;
    rejectedBy?: mongoose.Types.ObjectId | null;
    rejectionActionType?: number | null;
    status?: AttendanceApprovalStatus;
  }>
) {
  const meta = hydrateApprovalActorStatuses(approval);
  approval.siteStatus = meta.siteStatus;
  approval.companyStatus = meta.companyStatus;
  return meta;
}

export type ApprovalListStatusFilterBy = "site" | "company";

export function buildApprovalStatusAggregationStages(
  statusFilter?: number | number[],
  filterBy: ApprovalListStatusFilterBy = "company",
  extraFilters?: {
    siteStatus?: number;
    companyStatus?: number;
    companyStatusIn?: number[];
    siteStatusIn?: number[];
  }
): mongoose.PipelineStage[] {
  const stages: mongoose.PipelineStage[] = [
    {
      $addFields: {
        _siteStatus: {
          $ifNull: [
            "$siteStatus",
            {
              $cond: [
                { $ifNull: ["$siteApprovedBy", false] },
                AttendanceApprovalStatus.APPROVED,
                {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", AttendanceApprovalStatus.REJECTED] },
                        {
                          $eq: [
                            {
                              $ifNull: [
                                "$companyStatus",
                                {
                                  $cond: [
                                    { $ifNull: ["$companyApprovedBy", false] },
                                    AttendanceApprovalStatus.APPROVED,
                                    {
                                      $cond: [
                                        {
                                          $or: [
                                            { $ne: [{ $ifNull: ["$rejectionActionType", null] }, null] },
                                            { $ifNull: ["$rejectedBy", false] },
                                          ],
                                        },
                                        AttendanceApprovalStatus.REJECTED,
                                        AttendanceApprovalStatus.PENDING,
                                      ],
                                    },
                                  ],
                                },
                              ],
                            },
                            AttendanceApprovalStatus.PENDING,
                          ],
                        },
                      ],
                    },
                    AttendanceApprovalStatus.REJECTED,
                    AttendanceApprovalStatus.PENDING,
                  ],
                },
              ],
            },
          ],
        },
        _companyStatus: {
          $ifNull: [
            "$companyStatus",
            {
              $cond: [
                { $ifNull: ["$companyApprovedBy", false] },
                AttendanceApprovalStatus.APPROVED,
                {
                  $cond: [{ $eq: ["$status", AttendanceApprovalStatus.REJECTED] }, AttendanceApprovalStatus.REJECTED, AttendanceApprovalStatus.PENDING],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  if (statusFilter != null) {
    const filterField = filterBy === "site" ? "_siteStatus" : "_companyStatus";
    if (Array.isArray(statusFilter)) {
      if (statusFilter.length === 1) {
        stages.push({ $match: { [filterField]: statusFilter[0] } });
      } else if (statusFilter.length > 1) {
        stages.push({ $match: { [filterField]: { $in: statusFilter } } });
      }
    } else {
      stages.push({ $match: { [filterField]: statusFilter } });
    }
  }

  if (extraFilters?.siteStatusIn != null && extraFilters.siteStatusIn.length > 0) {
    stages.push({ $match: { _siteStatus: { $in: extraFilters.siteStatusIn } } });
  } else if (extraFilters?.siteStatus != null) {
    stages.push({ $match: { _siteStatus: extraFilters.siteStatus } });
  }

  if (extraFilters?.companyStatusIn != null && extraFilters.companyStatusIn.length > 0) {
    stages.push({ $match: { _companyStatus: { $in: extraFilters.companyStatusIn } } });
  } else if (extraFilters?.companyStatus != null) {
    stages.push({ $match: { _companyStatus: extraFilters.companyStatus } });
  }

  return stages;
}

/** Only approved or not-applicable sides count toward payroll (effective hours ignore approval). */
export function isApprovalSideCountable(status?: number | null): boolean {
  return status == null || status === AttendanceApprovalStatus.APPROVED;
}

/** Whether check-in/out sessions should affect payroll until approval is resolved. */
export function isAttendanceSessionCountable(attendance: {
  checkInApprovalStatus?: number | null;
  checkOutApprovalStatus?: number | null;
}): boolean {
  return (
    isApprovalSideCountable(attendance.checkInApprovalStatus) &&
    isApprovalSideCountable(attendance.checkOutApprovalStatus)
  );
}
