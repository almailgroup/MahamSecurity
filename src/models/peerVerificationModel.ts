import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { PeerVerificationFailureReason, PeerVerificationStatus } from "../utils/enum";

export interface IPeerVerification {
  companyId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  guardId: mongoose.Types.ObjectId;
  assignedColleagueIds: mongoose.Types.ObjectId[];
  colleagueId?: mongoose.Types.ObjectId | null;
  schedulingId?: mongoose.Types.ObjectId | null;
  shiftId?: mongoose.Types.ObjectId | null;
  attendanceId?: mongoose.Types.ObjectId | null;
  dailyAttendanceId?: mongoose.Types.ObjectId | null;
  assignedBy: mongoose.Types.ObjectId;
  status: PeerVerificationStatus;
  failureReason?: PeerVerificationFailureReason | null;
  photoUrl?: string | null;
  submitNote?: string | null;
  location?: {
    type: "Point";
    coordinates: [number, number];
  } | null;
  capturedAt?: Date | null;
  deadlineAt: Date;
  reviewedBy?: mongoose.Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNote?: string | null;
  isDeleted: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const peerVerificationSchema = new Schema<IPeerVerification>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      required: true,
      index: true,
    },
    siteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    assignedColleagueIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    colleagueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    schedulingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
      default: null,
    },
    shiftId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.ShiftingModel,
      default: null,
    },
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
      default: null,
    },
    dailyAttendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.DailyAttendance,
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    status: {
      type: Number,
      enum: PeerVerificationStatus,
      default: PeerVerificationStatus.PENDING,
      index: true,
    },
    failureReason: {
      type: Number,
      enum: PeerVerificationFailureReason,
      default: null,
    },
    photoUrl: {
      type: String,
      default: null,
    },
    submitNote: {
      type: String,
      default: null,
    },
    location: {
      type: new Schema(
        {
          type: { type: String, enum: ["Point"], default: "Point" },
          coordinates: { type: [Number], default: undefined },
        },
        { _id: false }
      ),
      required: false,
      default: null,
    },
    capturedAt: {
      type: Date,
      default: null,
    },
    deadlineAt: {
      type: Date,
      required: true,
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: null,
    },
    isDeleted: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

peerVerificationSchema.index({
  companyId: 1,
  status: 1,
  isDeleted: 1,
  createdAt: -1,
});
peerVerificationSchema.index({
  guardId: 1,
  attendanceId: 1,
  status: 1,
  isDeleted: 1,
});
peerVerificationSchema.index(
  { guardId: 1, attendanceId: 1 },
  {
    unique: true,
    name: "unique_pending_peer_verification",
    partialFilterExpression: {
      status: PeerVerificationStatus.PENDING,
      isDeleted: 0,
    },
  }
);
peerVerificationSchema.index({
  assignedColleagueIds: 1,
  status: 1,
  isDeleted: 1,
});

export const PeerVerification = model<IPeerVerification>(
  AppStatic.modelConstants.PeerVerificationModel,
  peerVerificationSchema
);

const migrateStatusToZeroBased = async () => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connection.asPromise();
  }
  const migrations = PeerVerification.db.collection("schema_migrations");
  const key = "peerVerificationStatusZeroBased";
  const existing = await migrations.findOne({ key, completed: true });
  if (existing) return;

  await PeerVerification.collection.bulkWrite(
    [
      { updateMany: { filter: { status: 1 }, update: { $set: { status: 0 } } } },
      { updateMany: { filter: { status: 2 }, update: { $set: { status: 1 } } } },
      { updateMany: { filter: { status: 3 }, update: { $set: { status: 2 } } } },
      { updateMany: { filter: { status: 4 }, update: { $set: { status: 3 } } } },
    ],
    { ordered: true }
  );

  await migrations.updateOne(
    { key },
    { $set: { key, completed: true, appliedAt: new Date() } },
    { upsert: true }
  );
};

const migrateLatitudeLongitudeToLocation = async () => {
  const migrations = PeerVerification.db.collection("schema_migrations");
  const key = "peerVerificationLocationPoint";
  const existing = await migrations.findOne({ key, completed: true });
  if (existing) return;

  await PeerVerification.collection.updateMany({ $or: [{ latitude: { $exists: true } }, { longitude: { $exists: true } }] }, [
    {
      $set: {
        location: {
          $cond: [
            {
              $and: [
                { $eq: [{ $type: "$latitude" }, "number"] },
                { $eq: [{ $type: "$longitude" }, "number"] },
              ],
            },
            { type: "Point", coordinates: ["$longitude", "$latitude"] },
            null,
          ],
        },
      },
    },
    { $unset: ["latitude", "longitude"] },
  ]);

  await migrations.updateOne(
    { key },
    { $set: { key, completed: true, appliedAt: new Date() } },
    { upsert: true }
  );
};

const ensureUniquePendingPeerVerification = async () => {
  await migrateStatusToZeroBased();
  await migrateLatitudeLongitudeToLocation();
  const groups = await PeerVerification.aggregate<{ ids: mongoose.Types.ObjectId[] }>([
    {
      $match: {
        status: PeerVerificationStatus.PENDING,
        isDeleted: 0,
        attendanceId: { $type: "objectId" },
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: { guardId: "$guardId", attendanceId: "$attendanceId" },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  const extraIds = groups.flatMap((group) => group.ids.slice(1));
  if (extraIds.length) {
    await PeerVerification.updateMany(
      { _id: { $in: extraIds } },
      {
        $set: {
          status: PeerVerificationStatus.FAILED,
          failureReason: PeerVerificationFailureReason.DEADLINE,
        },
      }
    );
  }

  await PeerVerification.syncIndexes();
};

ensureUniquePendingPeerVerification().catch((error) => {
  console.error("Unable to sync pending peer verification index", error);
});
