import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
} from "../enum";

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
            status: 1,
            siteStatus: 1,
            companyStatus: 1,
            isManualEntry: 1,
            rejectionActionType: 1,
            penaltyAmount: 1,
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
              { $eq: ["$checkInApprovalRequest.status", AttendanceApprovalStatus.REJECTED] },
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
              { $eq: ["$checkOutApprovalRequest.status", AttendanceApprovalStatus.REJECTED] },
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
            ],
          },
          "$checkOutApprovalRequest.penaltyAmount",
          null,
        ],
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
    },
  },
];
