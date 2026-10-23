import { PipelineStage } from "mongoose";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  DailyAttendanceStatus,
  ManualEntryRequestStatus,
  ManualEntrySource,
  UserType,
} from "../enum";
import moment from "moment-timezone";
import { DEFAULT_LATE_CHECK_IN_MINUTES } from "../constants/graceConfigConstants";

/** Resolve the latest pending manual entry request for a guard on the same calendar day. */
export function buildPendingManualEntryRequestLookupStages(timezone: string): PipelineStage[] {
  return [
    {
      $lookup: {
        from: "manualentryrequests",
        let: {
          guardId: "$assigneeId",
          companyId: "$companyId",
          dayDate: "$date",
          reqId: "$manualEntryRequestId",
          tz: timezone,
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$guardId", "$$guardId"] },
                  { $eq: ["$companyId", "$$companyId"] },
                  { $eq: ["$status", ManualEntryRequestStatus.PENDING] },
                  { $eq: ["$isDeleted", 0] },
                  {
                    $or: [
                      {
                        $and: [
                          { $ne: [{ $ifNull: ["$$reqId", null] }, null] },
                          { $eq: ["$_id", "$$reqId"] },
                        ],
                      },
                      {
                        $eq: [
                          {
                            $dateToString: {
                              format: "%Y-%m-%d",
                              date: "$date",
                              timezone: "$$tz",
                            },
                          },
                          {
                            $dateToString: {
                              format: "%Y-%m-%d",
                              date: "$$dayDate",
                              timezone: "$$tz",
                            },
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
          { $sort: { createdAt: -1 } },
          {
            $lookup: {
              from: "users",
              localField: "requestedBy",
              foreignField: "_id",
              pipeline: [{ $project: { name: 1 } }],
              as: "requestedByUser",
            },
          },
          {
            $unwind: {
              path: "$requestedByUser",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              _id: 1,
              actionType: 1,
              status: 1,
              checkInTime: 1,
              checkOutTime: 1,
              penaltyAmount: 1,
              reason: 1,
              createdAt: 1,
              requestedByName: "$requestedByUser.name",
            },
          },
        ],
        as: "pendingManualEntryRequestArr",
      },
    },
    {
      $addFields: {
        pendingManualEntryRequests: "$pendingManualEntryRequestArr",
        pendingManualEntryRequest: { $arrayElemAt: ["$pendingManualEntryRequestArr", 0] },
        latestPendingManualEntryActionType: {
          $arrayElemAt: ["$pendingManualEntryRequestArr.actionType", 0],
        },
      },
    },
  ];
}

/** Resolve site/company request metadata for the applied manual entry linked on the daily row. */
export function buildAppliedManualEntryRequestLookupStages(): PipelineStage[] {
  return [
    {
      $lookup: {
        from: "manualentryrequests",
        localField: "manualEntryRequestId",
        foreignField: "_id",
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$isDeleted", 0] },
            },
          },
          {
            $lookup: {
              from: "users",
              localField: "requestedBy",
              foreignField: "_id",
              pipeline: [{ $project: { name: 1 } }],
              as: "requestedByUser",
            },
          },
          {
            $unwind: {
              path: "$requestedByUser",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              source: 1,
              requestedByName: "$requestedByUser.name",
            },
          },
        ],
        as: "appliedManualEntryRequestArr",
      },
    },
    {
      $addFields: {
        manualEntryRequestedByName: {
          $arrayElemAt: ["$appliedManualEntryRequestArr.requestedByName", 0],
        },
        manualEntrySource: {
          $arrayElemAt: ["$appliedManualEntryRequestArr.source", 0],
        },
      },
    },
  ];
}

/** Resolve display name for the user who applied a manual entry on the daily row. */
export function buildManualEntryAppliedByLookupStages(): PipelineStage[] {
  return [
    {
      $lookup: {
        from: "users",
        localField: "manualEntryAppliedBy",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1 } }],
        as: "manualEntryAppliedByUserArr",
      },
    },
    {
      $addFields: {
        manualEntryAppliedByName: {
          $arrayElemAt: ["$manualEntryAppliedByUserArr.name", 0],
        },
      },
    },
  ];
}

/** Resolve shift times from the first linked schedule row (reliable when schedule is still an array). */
export function buildShiftingLookupStage(): PipelineStage {
  return {
    $lookup: {
      from: "shiftings",
      let: { shiftId: { $arrayElemAt: ["$schedule.shiftId", 0] } },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $ne: ["$$shiftId", null] },
                { $eq: ["$_id", "$$shiftId"] },
                { $eq: ["$isDeleted", 0] },
              ],
            },
          },
        },
        {
          $project: {
            _id: 1,
            shiftName: 1,
            startTime: 1,
            endTime: 1,
          },
        },
      ],
      as: "shifting",
    },
  };
}

/** Sub-pipeline stages for $lookup from attendances collection (enriches approval rejection badges). */
export const attendanceRecordsLookupPipeline: Record<string, unknown>[] = [
  {
    $match: {
      $expr: {
        $and: [
          { $isArray: "$$attendanceIds" },
          { $in: ["$_id", "$$attendanceIds"] },
          { $eq: ["$isDeleted", 0] },
        ],
      },
    },
  },
  {
    $lookup: {
      from: "attendanceapprovals",
      let: { attendanceId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$attendanceId", "$$attendanceId"] },
                { $eq: ["$isDeleted", 0] },
              ],
            },
          },
        },
        { $sort: { createdAt: -1 } },
        {
          $project: {
            _id: 1,
            type: 1,
            siteStatus: 1,
            companyStatus: 1,
            rejectionActionType: 1,
            penaltyAmount: 1,
            penaltyRevoked: 1,
            rejectionReason: 1,
            scheduledTime: 1,
            actualTime: 1,
          },
        },
      ],
      as: "approvalRequests",
    },
  },
  {
    $addFields: {
      checkInApprovalRequest: {
        $arrayElemAt: [
          {
            $filter: {
              input: "$approvalRequests",
              as: "req",
              cond: { $in: ["$$req.type", [AttendanceApprovalType.LATE_CHECK_IN]] },
            },
          },
          0,
        ],
      },
      checkOutApprovalRequest: {
        $arrayElemAt: [
          {
            $filter: {
              input: "$approvalRequests",
              as: "req",
              cond: { $in: ["$$req.type", [AttendanceApprovalType.EARLY_CHECK_OUT]] },
            },
          },
          0,
        ],
      },
    },
  },
  {
    $addFields: {
      checkInRejectionActionType: {
        $cond: [
          {
            $and: [
              { $ne: ["$checkInApprovalRequest", null] },
              { $eq: ["$checkInApprovalRequest.companyStatus", AttendanceApprovalStatus.REJECTED] },
              { $ne: ["$checkInApprovalRequest.rejectionActionType", null] },
            ],
          },
          "$checkInApprovalRequest.rejectionActionType",
          null,
        ],
      },
      checkOutRejectionActionType: {
        $cond: [
          {
            $and: [
              { $ne: ["$checkOutApprovalRequest", null] },
              { $eq: ["$checkOutApprovalRequest.companyStatus", AttendanceApprovalStatus.REJECTED] },
              { $ne: ["$checkOutApprovalRequest.rejectionActionType", null] },
            ],
          },
          "$checkOutApprovalRequest.rejectionActionType",
          null,
        ],
      },
      checkInPenaltyAmount: {
        $cond: [
          {
            $and: [
              { $ne: ["$checkInApprovalRequest", null] },
              {
                $eq: [
                  "$checkInApprovalRequest.rejectionActionType",
                  AttendanceRejectionActionType.PENALTY_DEDUCTION,
                ],
              },
              { $ne: ["$checkInApprovalRequest.penaltyRevoked", true] },
            ],
          },
          "$checkInApprovalRequest.penaltyAmount",
          null,
        ],
      },
      checkOutPenaltyAmount: {
        $cond: [
          {
            $and: [
              { $ne: ["$checkOutApprovalRequest", null] },
              {
                $eq: [
                  "$checkOutApprovalRequest.rejectionActionType",
                  AttendanceRejectionActionType.PENALTY_DEDUCTION,
                ],
              },
              { $ne: ["$checkOutApprovalRequest.penaltyRevoked", true] },
            ],
          },
          "$checkOutApprovalRequest.penaltyAmount",
          null,
        ],
      },
    },
  },
  {
    $lookup: {
      from: "manualentryrequests",
      let: { attendanceId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$attendanceId", "$$attendanceId"] },
                { $eq: ["$status", ManualEntryRequestStatus.APPLIED] },
                { $eq: ["$isDeleted", 0] },
              ],
            },
          },
        },
        { $sort: { appliedAt: -1, createdAt: -1 } },
        { $limit: 1 },
        {
          $lookup: {
            from: "users",
            localField: "requestedBy",
            foreignField: "_id",
            pipeline: [{ $project: { name: 1 } }],
            as: "requestedByUser",
          },
        },
        {
          $unwind: {
            path: "$requestedByUser",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            source: 1,
            requestedByName: "$requestedByUser.name",
          },
        },
      ],
      as: "linkedManualEntryRequestArr",
    },
  },
  {
    $lookup: {
      from: "manualentryrequests",
      let: { attendanceId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$attendanceId", "$$attendanceId"] },
                { $eq: ["$source", ManualEntrySource.COMPANY_DIRECT] },
                { $eq: ["$isDeleted", 0] },
              ],
            },
          },
        },
        { $limit: 1 },
        { $project: { _id: 1 } },
      ],
      as: "companyDirectManualEntryArr",
    },
  },
  {
    $lookup: {
      from: "users",
      localField: "manualCheckInBy",
      foreignField: "_id",
      pipeline: [{ $project: { name: 1, userType: 1 } }],
      as: "manualCheckInByUserArr",
    },
  },
  {
    $lookup: {
      from: "users",
      localField: "manualCheckOutBy",
      foreignField: "_id",
      pipeline: [{ $project: { name: 1 } }],
      as: "manualCheckOutByUserArr",
    },
  },
  {
    $addFields: {
      isCompanyDirectManualEntry: {
        $or: [
          {
            $gt: [{ $size: { $ifNull: ["$companyDirectManualEntryArr", []] } }, 0],
          },
          {
            $eq: [
              { $arrayElemAt: ["$linkedManualEntryRequestArr.source", 0] },
              ManualEntrySource.COMPANY_DIRECT,
            ],
          },
          {
            $and: [
              {
                $or: [{ $eq: ["$manualCheckIn", true] }, { $eq: ["$manualCheckOut", true] }],
              },
              {
                $in: [
                  { $arrayElemAt: ["$manualCheckInByUserArr.userType", 0] },
                  [UserType.COMPANY, UserType.COMPANY_ROLE],
                ],
              },
            ],
          },
        ],
      },
      manualEntryRequestedByName: {
        $arrayElemAt: ["$linkedManualEntryRequestArr.requestedByName", 0],
      },
      manualEntrySource: {
        $arrayElemAt: ["$linkedManualEntryRequestArr.source", 0],
      },
      manualCheckInByName: {
        $arrayElemAt: ["$manualCheckInByUserArr.name", 0],
      },
      manualCheckOutByName: {
        $arrayElemAt: ["$manualCheckOutByUserArr.name", 0],
      },
    },
  },
  {
    $project: {
      _id: 1,
      checkIn: 1,
      checkOut: 1,
      checkInLocation: 1,
      checkOutLocation: 1,
      manualCheckIn: 1,
      manualCheckOut: 1,
      autoCheckedOut: 1,
      selfieVerifications: 1,
      checkOutSelfieVerifications: 1,
      checkInApprovalStatus: 1,
      checkOutApprovalStatus: 1,
      checkInRejectionActionType: 1,
      checkOutRejectionActionType: 1,
      checkInPenaltyAmount: 1,
      checkOutPenaltyAmount: 1,
      checkInApprovalRequest: 1,
      checkOutApprovalRequest: 1,
      gracePolicySnapshot: 1,
      isCompanyDirectManualEntry: 1,
      manualEntryRequestedByName: 1,
      manualEntrySource: 1,
      manualCheckInByName: 1,
      manualCheckOutByName: 1,
    },
  },
];

/** Match dashboard "absent guards": ABSENT or SCHEDULED after shift start (or with no shift). */
export function buildAbsentGuardListMatchStage(zone: string): PipelineStage {
  const nowUtc = moment.utc().toDate();

  return {
    $match: {
      $expr: {
        $and: [
          { $eq: [{ $size: { $ifNull: ["$attendanceIds", []] } }, 0] },
          {
            $or: [
              { $eq: ["$status", DailyAttendanceStatus.ABSENT] },
              {
                $and: [
                  { $eq: ["$status", DailyAttendanceStatus.SCHEDULED] },
                  {
                    $or: [
                      { $eq: [{ $size: { $ifNull: ["$shifting", []] } }, 0] },
                      {
                        $in: [{ $arrayElemAt: ["$shifting.startTime", 0] }, [null, ""]],
                      },
                      {
                        $gte: [
                          nowUtc,
                          {
                            $dateFromParts: {
                              year: { $year: { date: "$date", timezone: zone } },
                              month: { $month: { date: "$date", timezone: zone } },
                              day: { $dayOfMonth: { date: "$date", timezone: zone } },
                              hour: {
                                $toInt: {
                                  $arrayElemAt: [
                                    { $split: [{ $arrayElemAt: ["$shifting.startTime", 0] }, ":"] },
                                    0,
                                  ],
                                },
                              },
                              minute: {
                                $toInt: {
                                  $arrayElemAt: [
                                    { $split: [{ $arrayElemAt: ["$shifting.startTime", 0] }, ":"] },
                                    1,
                                  ],
                                },
                              },
                              timezone: zone,
                            },
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  };
}

/** Same-day check-ins by guard (matches dashboard on-time/late logic). */
export function buildGuardDayCheckInsLookupStage(zone: string): PipelineStage {
  return {
    $lookup: {
      from: "attendances",
      let: { guardId: "$assigneeId", dayDate: "$date" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$userId", "$$guardId"] },
                { $eq: ["$isDeleted", 0] },
                {
                  $eq: [
                    {
                      $dateToString: {
                        format: "%Y-%m-%d",
                        date: "$checkIn",
                        timezone: zone,
                      },
                    },
                    {
                      $dateToString: {
                        format: "%Y-%m-%d",
                        date: "$$dayDate",
                        timezone: zone,
                      },
                    },
                  ],
                },
              ],
            },
          },
        },
        { $project: { checkIn: 1, lateCheckInTime: "$gracePolicySnapshot.lateCheckInTime" } },
        { $sort: { checkIn: 1 } },
      ],
      as: "dayCheckIns",
    },
  };
}

/** Match dashboard on-time / late counts: late only after shift start plus the check-in grace. */
export function buildCheckInTimingMatchStage(
  zone: string,
  timing: "onTime" | "late"
): PipelineStage {
  const firstCheckInExpr = { $arrayElemAt: ["$dayCheckIns.checkIn", 0] };
  const graceMinutesExpr = {
    $ifNull: [
      { $arrayElemAt: ["$dayCheckIns.lateCheckInTime", 0] },
      DEFAULT_LATE_CHECK_IN_MINUTES,
    ],
  };

  const shiftStartExpr = {
    $dateFromParts: {
      year: { $year: { date: "$date", timezone: zone } },
      month: { $month: { date: "$date", timezone: zone } },
      day: { $dayOfMonth: { date: "$date", timezone: zone } },
      hour: {
        $toInt: {
          $arrayElemAt: [{ $split: [{ $arrayElemAt: ["$shifting.startTime", 0] }, ":"] }, 0],
        },
      },
      minute: {
        $toInt: {
          $arrayElemAt: [{ $split: [{ $arrayElemAt: ["$shifting.startTime", 0] }, ":"] }, 1],
        },
      },
      timezone: zone,
    },
  };
  const graceEndExpr = {
    $dateAdd: {
      startDate: shiftStartExpr,
      unit: "minute",
      amount: graceMinutesExpr,
    },
  };

  const timingCondition: Record<string, unknown> =
    timing === "late"
      ? {
          $and: [
            {
              $not: {
                $in: [{ $arrayElemAt: ["$shifting.startTime", 0] }, [null, ""]],
              },
            },
            { $ne: [firstCheckInExpr, null] },
            {
              $gt: [firstCheckInExpr, graceEndExpr],
            },
          ],
        }
      : {
          $and: [
            { $ne: [firstCheckInExpr, null] },
            {
              $or: [
                { $eq: [{ $size: { $ifNull: ["$shifting", []] } }, 0] },
                { $in: [{ $arrayElemAt: ["$shifting.startTime", 0] }, [null, ""]] },
                {
                  $lte: [firstCheckInExpr, graceEndExpr],
                },
              ],
            },
          ],
        };

  return {
    $match: {
      $expr: {
        $and: [
          { $ne: [firstCheckInExpr, null] },
          timingCondition,
        ],
      },
    },
  };
}
