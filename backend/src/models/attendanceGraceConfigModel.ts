import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { GraceScopeType, UserType } from "../utils/enum";

export interface IAttendanceGraceConfig extends Document {
  companyId: mongoose.Types.ObjectId;
  scopeType: GraceScopeType;
  /**
   * Which workforce track this rule belongs to.
   * Employee (GUARD) and Site Supervisor have separate Company/Site defaults.
   * Person overrides (scope GUARD) also stamp the assignee's userType.
   */
  assigneeUserType: number;
  guardId?: mongoose.Types.ObjectId | null;
  guardGroupId?: mongoose.Types.ObjectId | null;
  siteManagmentId?: mongoose.Types.ObjectId | null;
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  isDeleted: boolean;
  createdBy?: mongoose.Types.ObjectId | null;
  updatedBy?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceGraceConfigSchema = new Schema<IAttendanceGraceConfig>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    scopeType: {
      type: String,
      enum: Object.values(GraceScopeType),
      required: true,
    },
    assigneeUserType: {
      type: Number,
      enum: [UserType.GUARD, UserType.SITE_SUPERVISOR],
      default: UserType.GUARD,
      required: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    guardGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.GuardGroupModel,
      default: null,
    },
    siteManagmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    lateCheckInTime: {
      type: Number,
      required: true,
      min: 0,
      max: 240,
    },
    earlyCheckOutTime: {
      type: Number,
      required: true,
      min: 0,
      max: 240,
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

// Scope validation hook
attendanceGraceConfigSchema.pre("validate", function (next) {
  const config = this as IAttendanceGraceConfig;

  if (
    config.assigneeUserType !== UserType.GUARD &&
    config.assigneeUserType !== UserType.SITE_SUPERVISOR
  ) {
    config.assigneeUserType = UserType.GUARD;
  }

  if (config.scopeType === GraceScopeType.COMPANY) {
    if (config.guardId || config.guardGroupId || config.siteManagmentId) {
      return next(new Error("Company scope cannot have guardId, guardGroupId, or siteManagmentId populated."));
    }
  } else if (config.scopeType === GraceScopeType.SITE) {
    if (!config.siteManagmentId || config.guardId || config.guardGroupId) {
      return next(new Error("Site scope must have only siteManagmentId populated."));
    }
  } else if (config.scopeType === GraceScopeType.GROUP) {
    if (!config.guardGroupId || config.guardId || config.siteManagmentId) {
      return next(new Error("Group scope must have only guardGroupId populated."));
    }
  } else if (config.scopeType === GraceScopeType.GUARD) {
    if (!config.guardId || config.guardGroupId || config.siteManagmentId) {
      return next(new Error("Guard scope must have only guardId populated."));
    }
  }

  next();
});

// Partial unique indexes for active configs — Company/Site are unique per assignee track
attendanceGraceConfigSchema.index(
  { companyId: 1, scopeType: 1, assigneeUserType: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, scopeType: GraceScopeType.COMPANY },
  }
);

attendanceGraceConfigSchema.index(
  { companyId: 1, siteManagmentId: 1, assigneeUserType: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false, scopeType: GraceScopeType.SITE },
  }
);

attendanceGraceConfigSchema.index(
  { companyId: 1, guardGroupId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, scopeType: GraceScopeType.GROUP } }
);

attendanceGraceConfigSchema.index(
  { companyId: 1, guardId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, scopeType: GraceScopeType.GUARD } }
);

export const AttendanceGraceConfig = model<IAttendanceGraceConfig>(
  AppStatic.modelConstants.AttendanceGraceConfigModel,
  attendanceGraceConfigSchema
);

let siteFieldMigration: Promise<void> | null = null;

/** Copy stored siteId onto siteManagmentId once, backfill assigneeUserType, then sync indexes. */
export function ensureGraceConfigSiteManagmentField(): Promise<void> {
  if (!siteFieldMigration) {
    siteFieldMigration = (async () => {
      await AttendanceGraceConfig.collection.updateMany({ siteId: { $exists: true } }, [
        { $set: { siteManagmentId: { $ifNull: ["$siteManagmentId", "$siteId"] } } },
        { $unset: "siteId" },
      ]);
      await AttendanceGraceConfig.collection.updateMany(
        {
          $or: [{ assigneeUserType: { $exists: false } }, { assigneeUserType: null }],
        },
        { $set: { assigneeUserType: UserType.GUARD } }
      );
      const indexes = await AttendanceGraceConfig.collection.indexes();
      for (const index of indexes) {
        if (!index.name || !index.key) continue;
        const keys = Object.keys(index.key);
        // Drop legacy unique indexes that did not include assigneeUserType
        if (Object.prototype.hasOwnProperty.call(index.key, "siteId")) {
          await AttendanceGraceConfig.collection.dropIndex(index.name);
          continue;
        }
        if (
          index.unique &&
          keys.includes("companyId") &&
          keys.includes("scopeType") &&
          !keys.includes("assigneeUserType") &&
          keys.length === 2
        ) {
          await AttendanceGraceConfig.collection.dropIndex(index.name);
          continue;
        }
        if (
          index.unique &&
          keys.includes("companyId") &&
          keys.includes("siteManagmentId") &&
          !keys.includes("assigneeUserType") &&
          !keys.includes("guardId") &&
          !keys.includes("guardGroupId")
        ) {
          await AttendanceGraceConfig.collection.dropIndex(index.name);
        }
      }
      await AttendanceGraceConfig.syncIndexes();
    })().catch((error) => {
      siteFieldMigration = null;
      console.error("Grace config siteManagmentId migration failed:", error);
    });
  }
  return siteFieldMigration;
}

/** Normalize query/body assignee track to GUARD (Employee) or SITE_SUPERVISOR. */
export function normalizeGraceAssigneeUserType(raw?: unknown): number {
  const n = Number(raw);
  if (n === UserType.SITE_SUPERVISOR) return UserType.SITE_SUPERVISOR;
  return UserType.GUARD;
}
