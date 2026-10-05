import { Types } from "mongoose";
import { User } from "../../models/userModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { CompanyLeavePolicy } from "../../models/companyLeavePolicyModel";
import { LeavePolicyApplicableFor, UserType } from "../enum";
import { usableApplicableForMatch } from "./companyLeavePolicyHelper";

const toObjectId = (value: string | Types.ObjectId) =>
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
        isDeleted: 0,
    });
    return Boolean(activeUser);
}

/** True when every id is an active, non-deleted Site Management user of the company. */
export async function areActiveCompanySites(
    companyId: string | Types.ObjectId,
    siteIds: string[]
): Promise<boolean> {
    const uniqueIds = [...new Set(siteIds)];
    if (uniqueIds.length === 0 || !uniqueIds.every((id) => Types.ObjectId.isValid(id))) return false;

    const count = await User.countDocuments({
        _id: { $in: uniqueIds.map((id) => new Types.ObjectId(id)) },
        companyId: toObjectId(companyId),
        userType: UserType.SITE_MANAGEMENT,
        isActive: 1,
        isDeleted: 0,
    });
    return count === uniqueIds.length;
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
