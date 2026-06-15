import mongoose from "mongoose";
import { AttendanceApprovalStatus } from "../enum";

export type ApprovalActorStatuses = {
  siteStatus: AttendanceApprovalStatus;
  companyStatus: AttendanceApprovalStatus;
  effectiveStatus: AttendanceApprovalStatus;
  canSiteUpdate: boolean;
};

/** Company decision wins when not pending; otherwise Site decision applies. */
export function resolveEffectiveApprovalStatus(
  siteStatus: AttendanceApprovalStatus,
  companyStatus: AttendanceApprovalStatus
): AttendanceApprovalStatus {
  if (companyStatus !== AttendanceApprovalStatus.PENDING) {
    return companyStatus;
  }
  if (siteStatus !== AttendanceApprovalStatus.PENDING) {
    return siteStatus;
  }
  return AttendanceApprovalStatus.PENDING;
}

export function canSiteUpdateApproval(companyStatus: AttendanceApprovalStatus): boolean {
  return companyStatus === AttendanceApprovalStatus.PENDING;
}

export function canSiteActOnApproval(meta: ApprovalActorStatuses): boolean {
  return (
    canSiteUpdateApproval(meta.companyStatus) &&
    meta.siteStatus === AttendanceApprovalStatus.PENDING
  );
}

export function canCompanyActOnApproval(meta: ApprovalActorStatuses): boolean {
  return meta.companyStatus === AttendanceApprovalStatus.PENDING;
}

export function hydrateApprovalActorStatuses(approval: {
  siteStatus?: AttendanceApprovalStatus | null;
  companyStatus?: AttendanceApprovalStatus | null;
  status?: AttendanceApprovalStatus;
  siteApprovedBy?: mongoose.Types.ObjectId | null;
  companyApprovedBy?: mongoose.Types.ObjectId | null;
  rejectedBy?: mongoose.Types.ObjectId | null;
  rejectionActionType?: number | null;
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
    if (approval.rejectionActionType != null || approval.rejectedBy) {
      companyStatus = AttendanceApprovalStatus.REJECTED;
    }
  }

  const effectiveStatus = resolveEffectiveApprovalStatus(siteStatus, companyStatus);

  return {
    siteStatus,
    companyStatus,
    effectiveStatus,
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
    effectiveStatus: meta.effectiveStatus,
    status: meta.effectiveStatus,
    canSiteUpdate: meta.canSiteUpdate,
  };
}

export function syncApprovalDocumentStatuses(
  approval: mongoose.HydratedDocument<{
    siteStatus?: AttendanceApprovalStatus | null;
    companyStatus?: AttendanceApprovalStatus | null;
    status: AttendanceApprovalStatus;
  }>
) {
  const meta = hydrateApprovalActorStatuses(approval);
  approval.siteStatus = meta.siteStatus;
  approval.companyStatus = meta.companyStatus;
  approval.status = meta.effectiveStatus;
  return meta;
}

export type ApprovalListStatusFilterBy = "effective" | "site" | "company";

export function buildEffectiveStatusAggregationStages(
  statusFilter?: number,
  filterBy: ApprovalListStatusFilterBy = "effective",
  extraFilters?: { siteStatus?: number; companyStatus?: number }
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
    {
      $addFields: {
        effectiveStatus: {
          $cond: [
            { $ne: ["$_companyStatus", AttendanceApprovalStatus.PENDING] },
            "$_companyStatus",
            {
              $cond: [
                { $ne: ["$_siteStatus", AttendanceApprovalStatus.PENDING] },
                "$_siteStatus",
                AttendanceApprovalStatus.PENDING,
              ],
            },
          ],
        },
      },
    },
  ];

  if (statusFilter != null) {
    const filterField =
      filterBy === "site"
        ? "_siteStatus"
        : filterBy === "company"
          ? "_companyStatus"
          : "effectiveStatus";
    stages.push({ $match: { [filterField]: statusFilter } });
  }

  if (extraFilters?.siteStatus != null) {
    stages.push({ $match: { _siteStatus: extraFilters.siteStatus } });
  }

  if (extraFilters?.companyStatus != null) {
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
