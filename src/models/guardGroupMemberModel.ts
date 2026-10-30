import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface IGuardGroupMember extends Document {
  companyId: mongoose.Types.ObjectId;
  guardGroupId: mongoose.Types.ObjectId;
  guardIds: mongoose.Types.ObjectId[];
  isDeleted: boolean;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const guardGroupMemberSchema = new Schema<IGuardGroupMember>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    guardGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.GuardGroupModel,
      required: true,
      index: true,
    },
    guardIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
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

// One active member document per group in the company
guardGroupMemberSchema.index(
  { companyId: 1, guardGroupId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

// A guard can belong to one active group. Empty member lists are not indexed,
// because MongoDB stores an empty array as null and would allow only one per company.
guardGroupMemberSchema.index(
  { companyId: 1, guardIds: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, "guardIds.0": { $exists: true } },
  }
);

let memberIndexReady: Promise<void> | null = null;

export function ensureGuardGroupMemberIndexes() {
  if (!memberIndexReady) {
    memberIndexReady = (async () => {
      const indexes = await GuardGroupMember.collection.indexes();
      for (const index of indexes) {
        const indexesGuardIds = index.unique && index.key && Object.prototype.hasOwnProperty.call(index.key, "guardIds");
        const excludesEmptyLists = Boolean(
          index.partialFilterExpression &&
            Object.prototype.hasOwnProperty.call(index.partialFilterExpression, "guardIds.0")
        );
        if (indexesGuardIds && !excludesEmptyLists && index.name) {
          await GuardGroupMember.collection.dropIndex(index.name);
        }
      }
      await GuardGroupMember.syncIndexes();
    })().catch((error: any) => {
      memberIndexReady = null;
      console.error("Guard group member index setup failed", error);
      const failure = new Error(error?.message || "Employee group member index setup failed");
      (failure as any).memberIndexSetupFailed = true;
      throw failure;
    });
  }
  return memberIndexReady;
}

export const GuardGroupMember = model<IGuardGroupMember>(
  AppStatic.modelConstants.GuardGroupMemberModel,
  guardGroupMemberSchema
);
