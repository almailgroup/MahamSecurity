import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export interface IGuardGroup extends Document {
  companyId: mongoose.Types.ObjectId;
  /** Employee (GUARD) vs Site Supervisor group track — separate name spaces */
  assigneeUserType: number;
  name: string;
  nameKey: string;
  description?: string;
  isDeleted: boolean;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const guardGroupSchema = new Schema<IGuardGroup>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    assigneeUserType: {
      type: Number,
      enum: [UserType.GUARD, UserType.SITE_SUPERVISOR],
      default: UserType.GUARD,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    nameKey: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

guardGroupSchema.pre("validate", function setNameKey(next) {
  if (this.name) {
    this.nameKey = this.name.trim().toLowerCase();
  }
  if (
    this.assigneeUserType !== UserType.GUARD &&
    this.assigneeUserType !== UserType.SITE_SUPERVISOR
  ) {
    this.assigneeUserType = UserType.GUARD;
  }
  next();
});

guardGroupSchema.index(
  { companyId: 1, assigneeUserType: 1, nameKey: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, nameKey: { $gt: "" } },
  }
);

let nameKeyReady: Promise<void> | null = null;

export function ensureGuardGroupNameKeys() {
  if (!nameKeyReady) {
    nameKeyReady = backfillGuardGroupNameKeys().catch((error) => {
      nameKeyReady = null;
      console.error("Guard group name index setup failed", error);
    });
  }
  return nameKeyReady;
}

async function backfillGuardGroupNameKeys() {
  await GuardGroup.collection.updateMany(
    {
      $or: [{ assigneeUserType: { $exists: false } }, { assigneeUserType: null }],
    },
    { $set: { assigneeUserType: UserType.GUARD } }
  );

  const groups = await GuardGroup.find({ isDeleted: false })
    .select("companyId assigneeUserType name nameKey createdAt")
    .sort({ createdAt: 1 })
    .lean();
  const seen = new Set<string>();

  for (const group of groups) {
    const baseKey = String(group.name || "").trim().toLowerCase();
    if (!baseKey) continue;
    const track = Number((group as any).assigneeUserType) || UserType.GUARD;
    const companyKey = `${String(group.companyId)}:${track}:${baseKey}`;
    const nameKey = seen.has(companyKey) ? `${baseKey} ${String(group._id)}` : baseKey;
    seen.add(companyKey);
    if (group.nameKey !== nameKey) {
      await GuardGroup.updateOne({ _id: group._id }, { $set: { nameKey } });
    }
  }

  const indexes = await GuardGroup.collection.indexes();
  for (const index of indexes) {
    if (!index.name || !index.key || !index.unique) continue;
    const keys = Object.keys(index.key);
    if (
      keys.includes("companyId") &&
      keys.includes("nameKey") &&
      !keys.includes("assigneeUserType")
    ) {
      await GuardGroup.collection.dropIndex(index.name).catch((): undefined => undefined);
    }
  }

  await GuardGroup.syncIndexes().catch((error) => {
    console.error("Unable to sync guard group name index", error);
  });
}

export const GuardGroup = model<IGuardGroup>(
  AppStatic.modelConstants.GuardGroupModel,
  guardGroupSchema
);
