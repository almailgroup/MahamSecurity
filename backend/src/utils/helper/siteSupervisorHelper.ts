import crypto from "crypto";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { User } from "../../models/userModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { CompanyLeavePolicy } from "../../models/companyLeavePolicyModel";
import { LeavePolicyApplicableFor, UserType } from "../enum";
import { usableApplicableForMatch } from "./companyLeavePolicyHelper";
import { throwError } from "../handler/errorHandler";

const SUPERVISOR_NUMBER_PREFIX = "SS";
const SUPERVISOR_NUMBER_DIGIT_LENGTH = 6;
const SUPERVISOR_NUMBER_MAX_VALUE = 10 ** SUPERVISOR_NUMBER_DIGIT_LENGTH;
const SUPERVISOR_NUMBER_GENERATION_MAX_ATTEMPTS = 25;

const toObjectId = (value: string | Types.ObjectId | { toString(): string }) =>
    value instanceof Types.ObjectId ? value : new Types.ObjectId(String(value));

export async function supervisorNumberExistsInCompany(
    companyId: string | Types.ObjectId,
    supervisorNumber: string,
    excludeUserId?: string
): Promise<boolean> {
    const trimmed = supervisorNumber.trim();
    if (!trimmed) return false;

    const candidates = await SiteSupervisor.find({
        companyId: toObjectId(companyId),
        supervisorNumber: { $regex: `^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        ...(excludeUserId && Types.ObjectId.isValid(excludeUserId)
            ? { user: { $ne: new Types.ObjectId(excludeUserId) } }
            : {}),
    })
        .select("user")
        .lean();

    if (candidates.length === 0) return false;

    const activeUser = await User.exists({
        _id: { $in: candidates.map((c) => c.user) },
        companyId: toObjectId(companyId),
        userType: UserType.SITE_SUPERVISOR,
        isDeleted: 0,
    });
    return Boolean(activeUser);
}

/** Company-scoped site supervisor id: SS + 6 digits, unique among that company's site supervisors. */
export async function generateUniqueSupervisorNumber(
    companyId: string | Types.ObjectId,
    excludeUserId?: string
): Promise<string> {
    for (let attempt = 0; attempt < SUPERVISOR_NUMBER_GENERATION_MAX_ATTEMPTS; attempt += 1) {
        const randomDigits = crypto.randomInt(0, SUPERVISOR_NUMBER_MAX_VALUE);
        const candidate = `${SUPERVISOR_NUMBER_PREFIX}${String(randomDigits).padStart(SUPERVISOR_NUMBER_DIGIT_LENGTH, "0")}`;
        const exists = await supervisorNumberExistsInCompany(companyId, candidate, excludeUserId);
        if (!exists) return candidate;
    }

    return throwError(
        "siteSupervisor.Unable_to_generate_supervisor_number",
        StatusCodes.INTERNAL_SERVER_ERROR
    );
}

/**
 * True when every id is a non-deleted Site Management user of the company that may be in the
 * supervisor's list: active, or inactive but already assigned to this supervisor. A site
 * switched off after it was assigned therefore stays on the supervisor when the company
 * saves them, while an inactive site still cannot be newly added.
 */
export async function areAssignableCompanySites(
    companyId: string | Types.ObjectId,
    siteIds: string[],
    siteSupervisorUserId?: string
): Promise<boolean> {
    const uniqueIds = [...new Set(siteIds)];
    if (uniqueIds.length === 0 || !uniqueIds.every((id) => Types.ObjectId.isValid(id))) return false;

    const assignedIds = new Set<string>();
    if (siteSupervisorUserId && Types.ObjectId.isValid(siteSupervisorUserId)) {
        const profile = await SiteSupervisor.findOne({ user: new Types.ObjectId(siteSupervisorUserId) })
            .select("siteManagementIds")
            .lean();
        for (const id of profile?.siteManagementIds ?? []) assignedIds.add(String(id));
    }

    const sites = await User.find({
        _id: { $in: uniqueIds.map((id) => new Types.ObjectId(id)) },
        companyId: toObjectId(companyId),
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
    })
        .select("_id isActive")
        .lean();
    if (sites.length !== uniqueIds.length) return false;

    return sites.every((site) => site.isActive === 1 || assignedIds.has(String(site._id)));
}

export async function isSiteLeavePolicyForCompany(
    companyId: string | Types.ObjectId,
    leavePolicyId: string
): Promise<boolean> {
    if (!Types.ObjectId.isValid(leavePolicyId)) return false;
    const policy = await CompanyLeavePolicy.exists({
        _id: new Types.ObjectId(leavePolicyId),
        companyId: toObjectId(companyId),
        ...usableApplicableForMatch(LeavePolicyApplicableFor.SITE),
    });
    return Boolean(policy);
}

/** Assigned site ObjectIds for a site supervisor. Empty when none / not found. */
export async function getSiteSupervisorAssignedSiteIds(
    userId: string | Types.ObjectId | { toString(): string },
    companyId?: string | Types.ObjectId | { toString(): string } | null
): Promise<Types.ObjectId[]> {
    const query: Record<string, Types.ObjectId> = { user: toObjectId(userId) };
    if (companyId != null && String(companyId) !== "") {
        query.companyId = toObjectId(companyId);
    }

    const profile = await SiteSupervisor.findOne(query).select("siteManagementIds").lean();
    return (profile?.siteManagementIds ?? []).map((id) => new Types.ObjectId(String(id)));
}

/** User ids of active site supervisors assigned to this site (Site Management user id). */
export async function getSiteSupervisorUserIdsForSite(
    siteId: string | Types.ObjectId | { toString(): string },
    companyId?: string | Types.ObjectId | { toString(): string } | null
): Promise<Types.ObjectId[]> {
    const query: Record<string, unknown> = { siteManagementIds: toObjectId(siteId) };
    if (companyId != null && String(companyId) !== "") {
        query.companyId = toObjectId(companyId);
    }

    const profiles = await SiteSupervisor.find(query).select("user").lean();
    const userIds = profiles
        .map((profile) => profile.user)
        .filter(Boolean)
        .map((id) => new Types.ObjectId(String(id)));

    if (!userIds.length) return [];

    // Only count active, non-deleted site supervisors (orphaned profile rows must not block escalation)
    const activeUsers = await User.find({
        _id: { $in: userIds },
        userType: UserType.SITE_SUPERVISOR,
        isActive: 1,
        isDeleted: 0,
        ...(companyId != null && String(companyId) !== ""
            ? { companyId: toObjectId(companyId) }
            : {}),
    })
        .select("_id")
        .lean();

    return activeUsers.map((user) => user._id as Types.ObjectId);
}
