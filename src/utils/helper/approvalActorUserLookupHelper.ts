import mongoose from "mongoose";

export type ApprovalActionByUserProjection = {
  _id: mongoose.Types.ObjectId;
  name: string;
  userType: number;
} | null;

export function buildApprovalActorUserLookupStages(): mongoose.PipelineStage[] {
  return [
    {
      $lookup: {
        from: "users",
        localField: "siteApprovedBy",
        foreignField: "_id",
        as: "siteApprovedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$siteApprovedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "companyApprovedBy",
        foreignField: "_id",
        as: "companyApprovedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$companyApprovedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "rejectedBy",
        foreignField: "_id",
        as: "rejectedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$rejectedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        siteApprovedByUser: {
          $cond: {
            if: { $ifNull: ["$siteApprovedByUserArr._id", false] },
            then: {
              _id: "$siteApprovedByUserArr._id",
              name: "$siteApprovedByUserArr.name",
              userType: "$siteApprovedByUserArr.userType",
            },
            else: null,
          },
        },
        companyApprovedByUser: {
          $cond: {
            if: { $ifNull: ["$companyApprovedByUserArr._id", false] },
            then: {
              _id: "$companyApprovedByUserArr._id",
              name: "$companyApprovedByUserArr.name",
              userType: "$companyApprovedByUserArr.userType",
            },
            else: null,
          },
        },
        rejectedByUser: {
          $cond: {
            if: { $ifNull: ["$rejectedByUserArr._id", false] },
            then: {
              _id: "$rejectedByUserArr._id",
              name: "$rejectedByUserArr.name",
              userType: "$rejectedByUserArr.userType",
            },
            else: null,
          },
        },
      },
    },
  ];
}

export function buildManualEntryActorUserLookupStages(): mongoose.PipelineStage[] {
  return [
    {
      $lookup: {
        from: "users",
        localField: "requestedBy",
        foreignField: "_id",
        as: "requestedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$requestedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "appliedBy",
        foreignField: "_id",
        as: "appliedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$appliedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "rejectedBy",
        foreignField: "_id",
        as: "rejectedByUserArr",
        pipeline: [{ $project: { name: 1, userType: 1 } }],
      },
    },
    { $unwind: { path: "$rejectedByUserArr", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        requestedByUser: {
          $cond: {
            if: { $ifNull: ["$requestedByUserArr._id", false] },
            then: {
              _id: "$requestedByUserArr._id",
              name: "$requestedByUserArr.name",
              userType: "$requestedByUserArr.userType",
            },
            else: null,
          },
        },
        appliedByUser: {
          $cond: {
            if: { $ifNull: ["$appliedByUserArr._id", false] },
            then: {
              _id: "$appliedByUserArr._id",
              name: "$appliedByUserArr.name",
              userType: "$appliedByUserArr.userType",
            },
            else: null,
          },
        },
        rejectedByUser: {
          $cond: {
            if: { $ifNull: ["$rejectedByUserArr._id", false] },
            then: {
              _id: "$rejectedByUserArr._id",
              name: "$rejectedByUserArr.name",
              userType: "$rejectedByUserArr.userType",
            },
            else: null,
          },
        },
      },
    },
  ];
}
