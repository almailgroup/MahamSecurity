import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import {
    buildPolicyChangePreview,
    confirmPolicyChange,
    getActiveAssignment,
    hasPendingLeaves,
    overlayEligibleAfterDaysFromLeaveType,
} from "../../services/guardLeavePolicyService";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { Scheduling } from "../../models/schedulingModel";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import { buildLeavePolicyChangeLockKey } from "../../utils/helper/leaveRedisLockHelper";

const LEAVE_SUBJECT_USER_TYPES = [UserType.GUARD, UserType.SITE_SUPERVISOR];

const resolveGuardId = (req: Request): string => {
    const fromParams = (req.params.assigneeId || req.params.guardId) as string | undefined;
    const fromQuery = (req.query.assigneeId || req.query.guardId) as string | undefined;
    const fromBody = (req.body?.assigneeId || req.body?.guardId) as string | undefined;
    return String(fromParams ?? fromQuery ?? fromBody ?? "").trim();
};

const findLeaveSubjectUser = async (subjectUserId: string, companyId: unknown) =>
    User.findOne({
        _id: subjectUserId,
        companyId,
        userType: { $in: LEAVE_SUBJECT_USER_TYPES },
        isDeleted: 0,
    }).select("_id userType");

/** Site actors may only view leave balances for subjects on their assigned sites. */
const assertSiteActorCanAccessSubject = async (params: {
    actorUserType: number;
    actorUserId: unknown;
    companyId: unknown;
    subjectUserId: string;
    subjectUserType: number;
}) => {
    const { actorUserType, actorUserId, companyId, subjectUserId, subjectUserType } = params;
    if (
        actorUserType !== UserType.SITE_MANAGEMENT &&
        actorUserType !== UserType.SITE_SUPERVISOR
    ) {
        return true;
    }

    let siteScopeIds: string[] = [];
    if (actorUserType === UserType.SITE_MANAGEMENT) {
        siteScopeIds = [String(actorUserId)];
    } else {
        siteScopeIds = (await getSiteSupervisorAssignedSiteIds(actorUserId, companyId)).map(String);
    }

    if (subjectUserType === UserType.SITE_SUPERVISOR) {
        const ssProfile = await SiteSupervisor.findOne({ user: subjectUserId })
            .select("siteManagementIds")
            .lean();
        const assignedSites = (ssProfile?.siteManagementIds ?? []).map(String);
        if (assignedSites.some((id) => siteScopeIds.includes(id))) return true;
    } else {
        const guardProfile = await Guard.findOne({ user: subjectUserId })
            .select("siteManagementId")
            .lean();
        if (
            guardProfile?.siteManagementId &&
            siteScopeIds.includes(String(guardProfile.siteManagementId))
        ) {
            return true;
        }
    }

    const hasSiteSchedule = siteScopeIds.length
        ? await Scheduling.findOne({
              siteManagementId: { $in: siteScopeIds },
              assigneeId: subjectUserId,
              isDeleted: 0,
              isCancel: 1,
          })
              .select("_id")
              .lean()
        : null;

    return Boolean(hasSiteSchedule);
};

async function getLeaveBalances(req: Request, res: Response) {
    try {
        const guardId = resolveGuardId(req);
        const companyId = await getCompanyId(req);

        const subject = await findLeaveSubjectUser(guardId, companyId);

        if (!subject) {
            return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        const { userType, _id: loggedInUserId } = req.user as UserPayload;
        const allowed = await assertSiteActorCanAccessSubject({
            actorUserType: userType,
            actorUserId: loggedInUserId,
            companyId,
            subjectUserId: guardId,
            subjectUserType: Number(subject.userType),
        });
        if (!allowed) {
            return prepareErrorResponse(
                req,
                res,
                "auth.unauthorized_access",
                StatusCodes.FORBIDDEN
            );
        }

        const assignment = await getActiveAssignment(guardId);
        if (!assignment) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.leave_balances_fetched", {
                assignment: null,
                leaveBalances: [],
            });
        }

        const leaveBalances = await overlayEligibleAfterDaysFromLeaveType(
            assignment.leaveBalances.map((balance) => ({
                ...balance,
                remainingDays: Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0)),
            }))
        );

        return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.leave_balances_fetched", {
            assignment: {
                _id: assignment._id,
                policyId: assignment.policyId,
                policyName: assignment.policyName,
                leaveYearType: assignment.leaveYearType,
                effectiveFrom: assignment.effectiveFrom,
            },
            leaveBalances,
        });
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function canChangePolicy(req: Request, res: Response) {
    try {
        const guardId = resolveGuardId(req);
        const companyId = await getCompanyId(req);

        const subject = await findLeaveSubjectUser(guardId, companyId);

        if (!subject) {
            return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        const pending = await hasPendingLeaves(guardId);

        return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.leave_policy_can_change_checked", {
            canChange: !pending,
            reason: pending ? "guard.leave_policy_change_blocked_pending" : null,
        });
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function previewPolicyChange(req: Request, res: Response) {
    try {
        const guardId = resolveGuardId(req);
        const companyId = await getCompanyId(req);
        const { newPolicyId } = req.body as { newPolicyId: string };

        if (!newPolicyId) {
            return prepareErrorResponse(
                req,
                res,
                "leavePolicy1.policy_id_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const subject = await findLeaveSubjectUser(guardId, companyId);

        if (!subject) {
            return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        const preview = await buildPolicyChangePreview(
            guardId,
            companyId.toString(),
            newPolicyId
        );

        return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.leave_policy_change_preview", preview);
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function confirmPolicyChangeHandler(req: Request, res: Response) {
    const guardId = resolveGuardId(req);
    const policyLock = await acquireLock(buildLeavePolicyChangeLockKey(guardId));
    if (!policyLock) {
        return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const companyId = await getCompanyId(req);
        const { _id: confirmedBy } = req.user as UserPayload;
        const { newPolicyId, leaveBalanceOverrides } = req.body as {
            newPolicyId: string;
            leaveBalanceOverrides?: Array<{ leaveCode: string; allocatedDays: number }>;
        };

        if (!newPolicyId) {
            if (session.inTransaction()) await session.abortTransaction();
            return prepareErrorResponse(
                req,
                res,
                "leavePolicy1.policy_id_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const subject = await findLeaveSubjectUser(guardId, companyId);

        if (!subject) {
            if (session.inTransaction()) await session.abortTransaction();
            return prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        const result = await confirmPolicyChange(
            guardId,
            companyId.toString(),
            newPolicyId,
            confirmedBy.toString(),
            leaveBalanceOverrides,
            session
        );

        await session.commitTransaction();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.leave_policy_changed", result);
    } catch (error: any) {
        if (session.inTransaction()) await session.abortTransaction();
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    } finally {
        session.endSession();
        await releaseLock(policyLock);
    }
}

export default {
    getLeaveBalances,
    canChangePolicy,
    previewPolicyChange,
    confirmPolicyChangeHandler,
};
