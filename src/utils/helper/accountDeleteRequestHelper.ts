import mongoose from "mongoose";
import { User } from "../../models/userModel";
import {
  ChatStopReason,
  NotificationType,
  UserType,
} from "../enum";
import { softDeleteGraceConfigsForOwner } from "../../services/graceConfigService";
import { handleUserLifecycleStopForChat } from "./chatSiteChangeHelper";
import { emitForceLogout } from "./socketHelper";
import { invalidateAllUserTokens } from "./redisHelper";
import {
  checkGuardPendingRequests,
  checkSitePendingRequests,
  findSupervisorsByCompany,
} from "./userHelper";
import { sendNotification } from "../../controllers/notification/notificationController";
import { isPermission } from "../../middlewares/userPermission";
import { io } from "../../server";

/** Permission company-role users need to see the account-delete inbox */
export const ACCOUNT_DELETE_COMPANY_ROLE_LIST_PERMISSIONS = {
  [UserType.COMPANY_ROLE]: ["account_delete_req_list"],
};

export const COMPANY_INBOX_REQUESTER_TYPES = [
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
  UserType.COMPANY_ROLE,
];

/** Company Role may approve these; Company Role self-delete is Company-only */
export const COMPANY_ROLE_ACTABLE_REQUESTER_TYPES = [
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];

export const ADMIN_INBOX_REQUESTER_TYPES = [UserType.COMPANY, UserType.SUB_ADMIN];

export const ACCOUNT_DELETE_REQUEST_ONLY_TYPES = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
  UserType.SUB_ADMIN,
];

async function softDeleteSingleUser(params: {
  targetUser: any;
  performedBy: string | mongoose.Types.ObjectId;
  ownerCompanyId?: string | mongoose.Types.ObjectId | null;
}): Promise<void> {
  const { targetUser, performedBy, ownerCompanyId } = params;
  if (!targetUser || targetUser.isDeleted === 1) return;

  const companyId = ownerCompanyId || targetUser.companyId || null;
  if (companyId && targetUser.userType === UserType.GUARD) {
    await softDeleteGraceConfigsForOwner({
      companyId,
      guardId: targetUser._id,
      updatedBy: performedBy,
    });
  } else if (companyId && targetUser.userType === UserType.SITE_MANAGEMENT) {
    await softDeleteGraceConfigsForOwner({
      companyId,
      siteManagmentId: targetUser._id,
      updatedBy: performedBy,
    });
  }

  targetUser.isActive = 2;
  targetUser.isDeleted = 1;
  targetUser.deletedAt = new Date();
  await targetUser.save();

  if (targetUser.userType === UserType.GUARD) {
    await checkGuardPendingRequests(targetUser._id.toString());
  } else if (
    targetUser.userType === UserType.SITE_SUPERVISOR ||
    targetUser.userType === UserType.SITE_MANAGEMENT
  ) {
    await checkSitePendingRequests(targetUser._id.toString());
  }

  await handleUserLifecycleStopForChat({
    userId: targetUser._id.toString(),
    stopReason: ChatStopReason.USER_DELETED,
    io,
  });
  emitForceLogout(targetUser._id.toString(), "Your account has been deleted");
  await invalidateAllUserTokens(targetUser._id.toString());
}

/** Soft-delete one user (Guard / SM / SS / Role / Sub-admin). */
export async function softDeleteAccountDeleteTarget(params: {
  userId: string | mongoose.Types.ObjectId;
  performedBy: string | mongoose.Types.ObjectId;
  companyId?: string | mongoose.Types.ObjectId | null;
}): Promise<void> {
  const targetUser = await User.findById(params.userId);
  if (!targetUser || targetUser.isDeleted === 1) return;
  await softDeleteSingleUser({
    targetUser,
    performedBy: params.performedBy,
    ownerCompanyId: params.companyId,
  });
}

/**
 * Soft-delete company user and all users under that company
 * (same blast radius as legacy company self-delete, with isDeleted=1).
 */
export async function softDeleteCompanyAccountCascade(params: {
  companyUserId: string | mongoose.Types.ObjectId;
  performedBy: string | mongoose.Types.ObjectId;
}): Promise<void> {
  const companyUser = await User.findById(params.companyUserId);
  if (!companyUser || companyUser.isDeleted === 1) {
    // Still cascade related users if company already flagged
  }

  const relatedUsers = await User.find({
    $or: [{ _id: params.companyUserId }, { companyId: params.companyUserId }],
    isDeleted: 0,
  });

  for (const related of relatedUsers) {
    await softDeleteSingleUser({
      targetUser: related,
      performedBy: params.performedBy,
      ownerCompanyId: params.companyUserId,
    });
  }
}

/** Accept both mongoose.Types.ObjectId and Schema.Types.ObjectId from documents. */
type AccountDeleteIdLike = string | mongoose.Types.ObjectId | mongoose.Schema.Types.ObjectId;

export async function notifyAccountDeleteRecipients(params: {
  recipientIds: Array<AccountDeleteIdLike>;
  senderId: AccountDeleteIdLike;
  title: string;
  message: string;
  notificationType: NotificationType;
  siteManagementId?: AccountDeleteIdLike | null;
}): Promise<void> {
  const unique = [...new Set(params.recipientIds.map((id) => String(id)).filter(Boolean))];
  for (const recipientId of unique) {
    await sendNotification({
      title: params.title,
      message: params.message,
      senderId: params.senderId,
      recipientId,
      notificationType: params.notificationType,
      siteManagementId: params.siteManagementId || undefined,
    });
  }
}

/**
 * Notify company owner + company-role users with account_delete_req_list.
 * Company Role self-delete is Company-only — set includeCompanyRoles=false for that case.
 */
export async function notifyCompanyAccountDeleteInbox(params: {
  companyId: AccountDeleteIdLike;
  senderId: AccountDeleteIdLike;
  title: string;
  message: string;
  notificationType: NotificationType;
  siteManagementId?: AccountDeleteIdLike | null;
  includeCompanyRoles?: boolean;
}): Promise<void> {
  const {
    companyId,
    senderId,
    title,
    message,
    notificationType,
    siteManagementId,
    includeCompanyRoles = true,
  } = params;

  if (!companyId) return;

  const recipientIds: string[] = [String(companyId)];

  if (includeCompanyRoles) {
    const supervisors = await findSupervisorsByCompany(String(companyId));
    for (const supervisor of supervisors) {
      const supervisorId = String(supervisor._id);
      if (supervisorId === String(senderId) || supervisorId === String(companyId)) {
        continue;
      }
      const hasPermission = await isPermission(
        supervisorId,
        UserType.COMPANY_ROLE,
        ACCOUNT_DELETE_COMPANY_ROLE_LIST_PERMISSIONS
      );
      if (hasPermission) {
        recipientIds.push(supervisorId);
      }
    }
  }

  await notifyAccountDeleteRecipients({
    recipientIds,
    senderId,
    title,
    message,
    notificationType,
    siteManagementId,
  });
}

export async function findAdminUserIds(): Promise<string[]> {
  const admins = await User.find({
    userType: UserType.ADMIN,
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id")
    .lean();
  return admins.map((a) => String(a._id));
}

export async function findAdminAndSubAdminUserIds(): Promise<string[]> {
  const users = await User.find({
    userType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] },
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id")
    .lean();
  return users.map((u) => String(u._id));
}
