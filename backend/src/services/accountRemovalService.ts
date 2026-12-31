import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";

import { Guard } from "../models/guardModel";
import { io } from "../server";
import { ChatStopReason, UserType } from "../utils/enum";
import { throwError } from "../utils/handler/errorHandler";
import { handleUserLifecycleStopForChat } from "../utils/helper/chatSiteChangeHelper";
import { invalidateAllUserTokens } from "../utils/helper/redisHelper";
import { emitForceLogout } from "../utils/helper/socketHelper";
import { cancelAndDeactivateTasksForUser } from "../utils/helper/taskHelper";
import {
    checkGuardActiveSchedules,
    checkGuardPendingRequests,
    checkSiteActiveSchedules,
    checkSitePendingRequests,
    inactiveShifting,
} from "../utils/helper/userHelper";
import { softDeleteGraceConfigsForOwner } from "./graceConfigService";
import { assertGuardHasNoPendingRequests } from "./guardDeleteValidationService";

/*
 * Deleting one account of a company (an employee, a site, a site supervisor, a staff member) or
 * a sub admin. The company's own Delete buttons and the platform admin's Delete on All accounts
 * run the same steps here, with the same checks. A delete is soft: the account is marked deleted
 * (isDeleted = 1) and its history stays. Each function expects a found, not yet deleted user.
 */

type Id = string | Types.ObjectId | { toString(): string };

/** A user document as found with User.findOne (only the fields these steps use). */
type AccountDoc = {
    _id: Types.ObjectId;
    isDeleted?: number;
    save: () => Promise<unknown>;
};

/** Signs the person out everywhere and ends their chats. */
async function endSessions(userId: string): Promise<void> {
    await handleUserLifecycleStopForChat({ userId, stopReason: ChatStopReason.USER_DELETED, io });
    await emitForceLogout(userId, "Your account has been deactivated");
    await invalidateAllUserTokens(userId);
}

/** An employee (guard). Refused while they have active schedules or pending requests. */
export async function removeGuardAccount(params: { guard: AccountDoc; companyId: Id; performedBy?: Id }) {
    const { guard, companyId, performedBy } = params;
    const guardId = String(guard._id);

    if (await checkGuardActiveSchedules(guardId)) {
        return throwError("guard.Cannot_delete_guard_with_active_schedules", StatusCodes.BAD_REQUEST);
    }
    await assertGuardHasNoPendingRequests(guardId, companyId);

    await softDeleteGraceConfigsForOwner({ companyId, guardId: guard._id, updatedBy: performedBy });
    guard.isDeleted = 1;
    await endSessions(guardId);
    // Close pending support tickets and complaints for this guard
    await checkGuardPendingRequests(guardId);
    await guard.save();
}

/** A site (its site management account). Refused while it has active schedules or employees. */
export async function removeSiteAccount(params: { site: AccountDoc; companyId: Id; performedBy?: Id }) {
    const { site, companyId, performedBy } = params;
    const siteId = String(site._id);

    if (await checkSiteActiveSchedules(siteId)) {
        return throwError("site.Cannot_delete_site_with_active_schedules", StatusCodes.BAD_REQUEST);
    }
    const guardAssigned = await Guard.findOne({ siteManagementId: siteId }).populate({
        path: "user",
        match: { isDeleted: 0 },
        select: "_id isDeleted isActive",
    });
    if (guardAssigned && guardAssigned.user) {
        return throwError("site.Cannot_delete_site_assigned_to_guard", StatusCodes.BAD_REQUEST);
    }

    await softDeleteGraceConfigsForOwner({ companyId, siteManagmentId: site._id, updatedBy: performedBy });
    site.isDeleted = 1;
    await endSessions(siteId);
    await inactiveShifting(siteId);
    // Cancel all tasks associated with this site
    await cancelAndDeactivateTasksForUser(siteId, UserType.SITE_SUPERVISOR);
    // Close pending support tickets and complaints for this site
    await checkSitePendingRequests(siteId);
    await site.save();
}

/** A site supervisor. */
export async function removeSiteSupervisorAccount(params: { user: AccountDoc }) {
    const { user } = params;
    user.isDeleted = 1;
    await user.save();
    await endSessions(String(user._id));
}

/** A company staff member (company role) or a sub admin. */
export async function removeRoleAccount(params: { user: AccountDoc }) {
    const { user } = params;
    user.isDeleted = 1;
    await endSessions(String(user._id));
    await user.save();
}
