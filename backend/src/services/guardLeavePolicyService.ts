import mongoose, { ClientSession, Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { CompanyLeavePolicy } from "../models/companyLeavePolicyModel";
import { CompanyLeaveType } from "../models/companyLeaveTypeModel";
import {
    GuardLeavePolicyAssignment,
    GuardLeaveBalanceSnapshot,
    GuardLeavePolicyAssignmentDoc,
} from "../models/guardLeavePolicyAssignmentModel";
import {
    GuardLeavePolicyTransition,
    LeaveSummaryItem,
} from "../models/guardLeavePolicyTransitionModel";
import { Guard } from "../models/guardModel";
import { SiteSupervisor } from "../models/siteSupervisorModel";
import { User } from "../models/userModel";
import { Leave } from "../models/leaveModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    CompanyLeaveTypeStatus,
    CompanyLeaveYearType,
    GuardLeavePolicyTransitionStatus,
    LeaveApprovalStatus,
    LeaveStatus,
    UserType,
    normalizeCompanyLeaveYearType,
} from "../utils/enum";
import { computeAssignmentEffectiveTo } from "./leaveYearResetService";

const linkAssignmentToSubjectProfile = async (
    userId: Types.ObjectId,
    policyObjectId: Types.ObjectId,
    assignmentId: Types.ObjectId,
    session?: ClientSession
) => {
    const user = await User.findById(userId).select("userType").session(session ?? null).lean();
    const profileUpdate = {
        $set: {
            leavePolicyId: policyObjectId,
            activeLeaveAssignmentId: assignmentId,
        },
    };
    if (user?.userType === UserType.SITE_SUPERVISOR) {
        await SiteSupervisor.findOneAndUpdate({ user: userId }, profileUpdate, { session });
        return;
    }
    await Guard.findOneAndUpdate({ user: userId }, profileUpdate, { session });
};

const resolveJoinDateForAssignment = async (
    userId: Types.ObjectId,
    session?: ClientSession
): Promise<Date | undefined> => {
    const user = await User.findById(userId).select("userType").session(session ?? null).lean();
    if (user?.userType === UserType.SITE_SUPERVISOR) {
        const profile = await SiteSupervisor.findOne({ user: userId })
            .select("joinDate")
            .session(session ?? null)
            .lean();
        return profile?.joinDate;
    }
    const guardProfile = await Guard.findOne({ user: userId })
        .select("joinDate")
        .session(session ?? null)
        .lean();
    return guardProfile?.joinDate;
};

export type LeaveBalanceOverride = {
    leaveCode: string;
    allocatedDays: number;
};

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

const buildLeaveSummary = (balances: GuardLeaveBalanceSnapshot[]): LeaveSummaryItem[] =>
    balances.map((balance) => ({
        leaveCode: balance.leaveCode,
        leaveName: balance.leaveName,
        allocated: balance.allocatedDays,
        taken: balance.takenDays,
        remaining: Math.max(0, balance.allocatedDays - balance.takenDays),
    }));

export const buildLeaveBalancesFromPolicyTypes = (
    leaveTypes: Array<{
        _id: Types.ObjectId;
        leaveName: string;
        leaveCode: string;
        leaveType: number;
        numberOfDaysPerYear: number;
        carryForwardDays: number;
        eligibleAfterDays: number;
        medicalDocumentRequired: boolean;
        advanceNoticeRequired: boolean;
        advanceNoticeDays: GuardLeaveBalanceSnapshot["advanceNoticeDays"];
    }>,
    overrides?: LeaveBalanceOverride[]
): GuardLeaveBalanceSnapshot[] => {
    const overrideMap = new Map(
        (overrides ?? []).map((item) => [item.leaveCode.toUpperCase(), item.allocatedDays])
    );

    return leaveTypes.map((leaveType) => ({
        companyLeaveTypeId: leaveType._id,
        leaveName: leaveType.leaveName,
        leaveCode: leaveType.leaveCode,
        leaveType: leaveType.leaveType,
        allocatedDays:
            overrideMap.get(leaveType.leaveCode.toUpperCase()) ?? leaveType.numberOfDaysPerYear,
        takenDays: 0,
        carryForwardDays: leaveType.carryForwardDays ?? 0,
        eligibleAfterDays: leaveType.eligibleAfterDays ?? 0,
        medicalDocumentRequired: Boolean(leaveType.medicalDocumentRequired),
        advanceNoticeRequired: Boolean(leaveType.advanceNoticeRequired),
        advanceNoticeDays: leaveType.advanceNoticeDays ?? [],
    }));
};

/** Use the current leave-type waiting period, including site-supervisor policies. */
export const overlayEligibleAfterDaysFromLeaveType = async <
    T extends { companyLeaveTypeId?: Types.ObjectId | string; eligibleAfterDays?: number }
>(
    balances: T[]
): Promise<T[]> => {
    const typeIds = balances
        .map((balance) => balance.companyLeaveTypeId)
        .filter((id): id is Types.ObjectId | string => Boolean(id));
    if (!typeIds.length) {
        return balances;
    }

    const leaveTypes = await CompanyLeaveType.find({ _id: { $in: typeIds } })
        .select("eligibleAfterDays")
        .lean();
    const eligibleAfterByTypeId = new Map(
        leaveTypes.map((leaveType) => [String(leaveType._id), Number(leaveType.eligibleAfterDays ?? 0)])
    );

    return balances.map((balance) => {
        const liveEligibleAfter = eligibleAfterByTypeId.get(String(balance.companyLeaveTypeId));
        if (liveEligibleAfter === undefined || !Number.isFinite(liveEligibleAfter)) {
            return balance;
        }
        return { ...balance, eligibleAfterDays: liveEligibleAfter };
    });
};

export const hasPendingLeaves = async (guardId: string | Types.ObjectId): Promise<boolean> => {
    const guardObjectId = toObjectId(guardId);
    const pendingCount = await Leave.countDocuments({
        userId: guardObjectId,
        isDeleted: 0,
        isCancelled: { $ne: true },
        $or: [
            { companyStatus: LeaveApprovalStatus.PENDING },
            {
                companyStatus: { $exists: false },
                status: LeaveStatus.PENDING,
            },
        ],
    });
    return pendingCount > 0;
};

export const getActiveAssignment = async (
    guardId: string | Types.ObjectId
): Promise<GuardLeavePolicyAssignmentDoc | null> =>
    GuardLeavePolicyAssignment.findOne({
        assigneeId: toObjectId(guardId),
        isActive: true,
    }).lean<GuardLeavePolicyAssignmentDoc>();

export const createAssignmentFromPolicy = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    policyId: string | Types.ObjectId,
    session?: ClientSession,
    overrides?: LeaveBalanceOverride[],
    options?: { deactivateExisting?: boolean; previousAssignmentId?: Types.ObjectId | null }
): Promise<GuardLeavePolicyAssignmentDoc> => {
    if (await hasPendingLeaves(guardId)) {
        throwError("guard.leave_policy_change_blocked_pending", StatusCodes.CONFLICT);
    }

    const guardObjectId = toObjectId(guardId);
    const companyObjectId = toObjectId(companyId);
    const policyObjectId = toObjectId(policyId);
    const now = new Date();

    const policy = await CompanyLeavePolicy.findOne({
        _id: policyObjectId,
        companyId: companyObjectId,
    })
        .session(session ?? null)
        .lean();

    if (!policy) {
        throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
    }

    const leaveTypes = await CompanyLeaveType.find({
        policyId: policyObjectId,
        companyId: companyObjectId,
        status: CompanyLeaveTypeStatus.ACTIVE,
    })
        .session(session ?? null)
        .lean();

    if (!leaveTypes.length) {
        throwError("leavePolicy1.leave_types_required", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    if (options?.deactivateExisting !== false) {
        await GuardLeavePolicyAssignment.updateMany(
            { assigneeId: guardObjectId, isActive: true },
            { $set: { isActive: false, effectiveTo: now } },
            { session }
        );
    }

    const leaveBalances = buildLeaveBalancesFromPolicyTypes(leaveTypes, overrides);

    const policyLeaveYearType = normalizeCompanyLeaveYearType(policy!.leaveYearType);

    let joinDate: Date | undefined;
    if (policyLeaveYearType === CompanyLeaveYearType.ANNIVERSARY) {
        joinDate = await resolveJoinDateForAssignment(guardObjectId, session);
    }

    const effectiveTo = computeAssignmentEffectiveTo({
        leaveYearType: policyLeaveYearType ?? CompanyLeaveYearType.CALENDAR,
        effectiveFrom: now,
        financialYearStart: policy!.financialYearStart,
        joinDate,
    });

    const [assignment] = await GuardLeavePolicyAssignment.create(
        [
            {
                assigneeId: guardObjectId,
                companyId: companyObjectId,
                policyId: policyObjectId,
                policyName: policy!.policyName,
                leaveYearType: policyLeaveYearType ?? CompanyLeaveYearType.CALENDAR,
                financialYearStart: policy!.financialYearStart,
                financialYearEnd: policy!.financialYearEnd,
                effectiveFrom: now,
                effectiveTo,
                isActive: true,
                leaveBalances,
                previousAssignmentId: options?.previousAssignmentId ?? null,
            },
        ],
        { session }
    );

    await linkAssignmentToSubjectProfile(
        guardObjectId,
        policyObjectId,
        assignment._id as Types.ObjectId,
        session
    );

    return assignment.toObject() as unknown as GuardLeavePolicyAssignmentDoc;
};

export const buildPolicyChangePreview = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    newPolicyId: string | Types.ObjectId
) => {
    if (await hasPendingLeaves(guardId)) {
        throwError("guard.leave_policy_change_blocked_pending", StatusCodes.CONFLICT);
    }

    const guardObjectId = toObjectId(guardId);
    const companyObjectId = toObjectId(companyId);
    const newPolicyObjectId = toObjectId(newPolicyId);

    const [currentAssignment, newPolicy, newLeaveTypes] = await Promise.all([
        getActiveAssignment(guardObjectId),
        CompanyLeavePolicy.findOne({ _id: newPolicyObjectId, companyId: companyObjectId }).lean(),
        CompanyLeaveType.find({
            policyId: newPolicyObjectId,
            companyId: companyObjectId,
            status: CompanyLeaveTypeStatus.ACTIVE,
        }).lean(),
    ]);

    if (!newPolicy) {
        throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
    }

    if (!newLeaveTypes.length) {
        throwError("leavePolicy1.leave_types_required", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const oldLeaveSummary = currentAssignment
        ? buildLeaveSummary(currentAssignment.leaveBalances)
        : [];

    const newBalances = buildLeaveBalancesFromPolicyTypes(newLeaveTypes);
    const newLeaveSummary = buildLeaveSummary(newBalances);

    return {
        currentPolicyId: currentAssignment?.policyId ?? null,
        newPolicyId: newPolicyObjectId,
        newPolicyName: newPolicy.policyName,
        oldLeaveSummary,
        newLeaveSummary,
        newLeaveBalances: newBalances,
    };
};

export const confirmPolicyChange = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    newPolicyId: string | Types.ObjectId,
    confirmedBy: string | Types.ObjectId,
    overrides?: LeaveBalanceOverride[],
    session?: ClientSession
) => {
    if (await hasPendingLeaves(guardId)) {
        throwError("guard.leave_policy_change_blocked_pending", StatusCodes.CONFLICT);
    }

    const guardObjectId = toObjectId(guardId);
    const companyObjectId = toObjectId(companyId);
    const newPolicyObjectId = toObjectId(newPolicyId);
    const now = new Date();

    const currentAssignment = await GuardLeavePolicyAssignment.findOne({
        assigneeId: guardObjectId,
        isActive: true,
    }).session(session ?? null);

    if (
        currentAssignment &&
        currentAssignment.policyId.toString() === newPolicyObjectId.toString()
    ) {
        throwError("guard.leave_policy_already_assigned", StatusCodes.CONFLICT);
    }

    const preview = await buildPolicyChangePreview(guardObjectId, companyObjectId, newPolicyObjectId);

    const newAssignment = await createAssignmentFromPolicy(
        guardObjectId,
        companyObjectId,
        newPolicyObjectId,
        session,
        overrides ?? preview.newLeaveBalances.map((b) => ({
            leaveCode: b.leaveCode,
            allocatedDays: b.allocatedDays,
        })),
        {
            deactivateExisting: true,
            previousAssignmentId: currentAssignment?._id ?? null,
        }
    );

    await GuardLeavePolicyTransition.create(
        [
            {
                guardId: guardObjectId,
                companyId: companyObjectId,
                oldAssignmentId: currentAssignment?._id ?? null,
                newAssignmentId: newAssignment._id,
                oldLeaveSummary: preview.oldLeaveSummary,
                newLeaveSummary: buildLeaveSummary(newAssignment.leaveBalances),
                effectiveFrom: now,
                status: GuardLeavePolicyTransitionStatus.CONFIRMED,
                confirmedBy: toObjectId(confirmedBy),
                confirmedAt: now,
            },
        ],
        { session }
    );

    // Lock previously approved leaves so they cannot be edited/cancelled under the new policy.
    await Leave.updateMany(
        {
            userId: guardObjectId,
            isDeleted: 0,
            isCancelled: { $ne: true },
            isPolicyChanged: { $ne: true },
            $or: [
                { companyStatus: LeaveApprovalStatus.APPROVED },
                {
                    companyStatus: { $exists: false },
                    status: LeaveStatus.APPROVED,
                },
            ],
        },
        {
            $set: {
                isPolicyChanged: true,
                policyChangedAt: now,
                previousLeavePolicyAssignmentId: currentAssignment?._id ?? null,
            },
        },
        { session }
    );

    return {
        assignment: newAssignment,
        oldLeaveSummary: preview.oldLeaveSummary,
        newLeaveSummary: buildLeaveSummary(newAssignment.leaveBalances),
    };
};

export const incrementTakenDays = async (
    guardId: string | Types.ObjectId,
    leaveCode: string,
    days: number,
    session?: ClientSession
) => {
    const assignment = await GuardLeavePolicyAssignment.findOne({
        assigneeId: toObjectId(guardId),
        isActive: true,
    })
        .select("_id leaveBalances")
        .lean();

    if (!assignment) return;

    const normalizedCode = leaveCode.toUpperCase();
    const balanceIndex = assignment.leaveBalances.findIndex((b) => b.leaveCode === normalizedCode);
    if (balanceIndex === -1) return;

    const currentTaken = assignment.leaveBalances[balanceIndex].takenDays ?? 0;

    await GuardLeavePolicyAssignment.updateOne(
        { _id: assignment._id },
        { $set: { [`leaveBalances.${balanceIndex}.takenDays`]: currentTaken + days } },
        { session }
    );
};

export const decrementTakenDays = async (
    guardId: string | Types.ObjectId,
    leaveCode: string,
    days: number,
    session?: ClientSession
) => {
    const assignment = await GuardLeavePolicyAssignment.findOne({
        assigneeId: toObjectId(guardId),
        isActive: true,
    })
        .select("_id leaveBalances")
        .lean();

    if (!assignment) return;

    const normalizedCode = leaveCode.toUpperCase();
    const balanceIndex = assignment.leaveBalances.findIndex((b) => b.leaveCode === normalizedCode);
    if (balanceIndex === -1) return;

    const currentTaken = assignment.leaveBalances[balanceIndex].takenDays ?? 0;

    await GuardLeavePolicyAssignment.updateOne(
        { _id: assignment._id },
        { $set: { [`leaveBalances.${balanceIndex}.takenDays`]: Math.max(0, currentTaken - days) } },
        { session }
    );
};

export const validateLeaveBalanceByTypeId = async (
    guardId: string | Types.ObjectId,
    companyLeaveTypeId: string | Types.ObjectId,
    requestedDays: number,
    fallbackLeaveCode?: string | null
) => {
    const assignment = await getActiveAssignment(guardId);
    if (!assignment) {
        throwError("guard.leave_assignment_not_found", StatusCodes.NOT_FOUND);
    }

    const typeObjectId = toObjectId(companyLeaveTypeId);
    let balance = assignment!.leaveBalances.find(
        (b) => b.companyLeaveTypeId?.toString() === typeObjectId.toString()
    );

    if (!balance && fallbackLeaveCode?.trim()) {
        const normalizedCode = fallbackLeaveCode.trim().toUpperCase();
        balance = assignment!.leaveBalances.find((b) => b.leaveCode === normalizedCode);
    }

    if (!balance) {
        throwError("leave.invalid_leave_type", StatusCodes.BAD_REQUEST);
    }

    const remaining = balance!.allocatedDays - (balance!.takenDays ?? 0);
    if (requestedDays > remaining) {
        throwError("leave.insufficient_leave_balance", StatusCodes.BAD_REQUEST);
    }

    const [balanceWithCurrentRule] = await overlayEligibleAfterDaysFromLeaveType([balance!]);
    return { assignment: assignment!, balance: balanceWithCurrentRule };
};

export const validateLeaveBalance = async (
    guardId: string | Types.ObjectId,
    leaveCode: string,
    requestedDays: number
) => {
    const assignment = await getActiveAssignment(guardId);
    if (!assignment) {
        throwError("guard.leave_assignment_not_found", StatusCodes.NOT_FOUND);
    }

    const normalizedCode = leaveCode.toUpperCase();
    const balance = assignment!.leaveBalances.find((b) => b.leaveCode === normalizedCode);
    if (!balance) {
        throwError("leave.invalid_leave_type", StatusCodes.BAD_REQUEST);
    }

    const remaining = balance!.allocatedDays - (balance!.takenDays ?? 0);
    if (requestedDays > remaining) {
        throwError("leave.insufficient_leave_balance", StatusCodes.BAD_REQUEST);
    }

    return { assignment: assignment!, balance: balance! };
};
