import { Types } from "mongoose";
import { User } from "../../models/userModel";
import { Inbox } from "../../models/inboxModel";
import { ChatGroup } from "../../models/chatGroupModel";
import { Guard } from "../../models/guardModel";
import { UserType, ConversationType } from "../enum";
import {
    getPeerSiteSupervisorIdsOnSharedSites,
    isChatCapableUserType,
} from "./chatContactHelper";
import { getSiteSupervisorAssignedSiteIds, getSiteSupervisorUserIdsForSite } from "./siteSupervisorHelper";

const GROUP_CREATOR_TYPES = [
    UserType.ADMIN,
    UserType.SUB_ADMIN,
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
];

const baseUserSelect = "_id name email mobile profileImage userType companyId isActive";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const searchRegex = (search?: string) => {
    const term = search?.trim();
    if (!term) return null;
    return { $regex: escapeRegex(term), $options: "i" };
};

const toContact = (u: {
    _id: Types.ObjectId;
    name?: string;
    email?: string;
    mobile?: string;
    profileImage?: string | null;
    userType: number;
}) => ({
    _id: String(u._id),
    name: u.name ?? "",
    email: u.email ?? "",
    mobile: u.mobile ?? "",
    profileImage: u.profileImage ?? null,
    userType: u.userType,
});

export type ChatGroupActor = {
    _id: string;
    userType: number;
    companyId?: string | null;
};

export const canCreateChatGroup = (userType: number) => GROUP_CREATOR_TYPES.includes(userType);

export const buildGroupCommonId = (groupId: string | Types.ObjectId) =>
    `group_${String(groupId)}`;

export const isGroupCommonId = (commonId?: string | null) =>
    Boolean(commonId && String(commonId).startsWith("group_"));

export const resolveCompanyIdForActor = (actor: ChatGroupActor): string | null => {
    if (actor.userType === UserType.COMPANY) return String(actor._id);
    return actor.companyId ? String(actor.companyId) : null;
};

const applySearch = (match: Record<string, unknown>, search?: string) => {
    const rx = searchRegex(search);
    if (!rx) return match;
    const searchOr = [{ name: rx }, { email: rx }, { mobile: rx }];
    if (match.$or && !match.$and) {
        match.$and = [{ $or: match.$or as unknown[] }, { $or: searchOr }];
        delete match.$or;
    } else if (match.$and) {
        (match.$and as unknown[]).push({ $or: searchOr });
    } else {
        match.$or = searchOr;
    }
    return match;
};

/** Eligible members for group create/add, by creator role matrix. */
export const listGroupEligibleContacts = async (
    actor: ChatGroupActor,
    options?: { search?: string; page?: number; limit?: number; excludeIds?: string[] }
) => {
    if (!canCreateChatGroup(actor.userType)) return [];

    const meId = String(actor._id);
    const companyId = resolveCompanyIdForActor(actor);
    const exclude = new Set([meId, ...(options?.excludeIds || []).map(String)]);
    let users: any[] = [];

    if (actor.userType === UserType.ADMIN || actor.userType === UserType.SUB_ADMIN) {
        // Admin / Sub Admin may only add Admin, Sub Admin, Company.
        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $nin: [...exclude].map((id) => new Types.ObjectId(id)) },
            userType: {
                $in: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY],
            },
        };
        applySearch(match, options?.search);
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (actor.userType === UserType.COMPANY || actor.userType === UserType.COMPANY_ROLE) {
        if (!companyId) return [];
        // Company / Company Role may also add Admin and Sub Admin.
        const or: Record<string, unknown>[] = [
            {
                companyId: new Types.ObjectId(companyId),
                userType: {
                    $in: [
                        UserType.COMPANY_ROLE,
                        UserType.SITE_MANAGEMENT,
                        UserType.SITE_SUPERVISOR,
                        UserType.GUARD,
                    ],
                },
            },
            { _id: new Types.ObjectId(companyId), userType: UserType.COMPANY },
            {
                userType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] },
            },
        ];
        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $nin: [...exclude].map((id) => new Types.ObjectId(id)) },
            $or: or,
        };
        applySearch(match, options?.search);
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (actor.userType === UserType.SITE_MANAGEMENT) {
        if (!companyId) return [];
        const guards = await Guard.find({
            siteManagementId: new Types.ObjectId(meId),
        })
            .select("user")
            .lean();
        const guardIds = guards.map((g) => new Types.ObjectId(String(g.user)));
        const supervisorIds = await getSiteSupervisorUserIdsForSite(meId, companyId);
        const or: Record<string, unknown>[] = [
            { _id: new Types.ObjectId(companyId), userType: UserType.COMPANY },
            {
                companyId: new Types.ObjectId(companyId),
                userType: UserType.COMPANY_ROLE,
            },
        ];
        if (guardIds.length) or.push({ _id: { $in: guardIds }, userType: UserType.GUARD });
        if (supervisorIds.length) {
            or.push({ _id: { $in: supervisorIds }, userType: UserType.SITE_SUPERVISOR });
        }
        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $nin: [...exclude].map((id) => new Types.ObjectId(id)) },
            $or: or,
        };
        applySearch(match, options?.search);
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (actor.userType === UserType.SITE_SUPERVISOR) {
        if (!companyId) return [];
        const siteIds = await getSiteSupervisorAssignedSiteIds(meId, companyId);
        const guards = siteIds.length
            ? await Guard.find({ siteManagementId: { $in: siteIds } }).select("user").lean()
            : [];
        const guardIds = guards.map((g) => new Types.ObjectId(String(g.user)));
        const peerSupervisorIds = await getPeerSiteSupervisorIdsOnSharedSites(
            meId,
            companyId,
            siteIds
        );
        const or: Record<string, unknown>[] = [
            { _id: new Types.ObjectId(companyId), userType: UserType.COMPANY },
            {
                companyId: new Types.ObjectId(companyId),
                userType: UserType.COMPANY_ROLE,
            },
        ];
        if (siteIds.length) {
            or.push({ _id: { $in: siteIds }, userType: UserType.SITE_MANAGEMENT });
        }
        if (guardIds.length) or.push({ _id: { $in: guardIds }, userType: UserType.GUARD });
        if (peerSupervisorIds.length) {
            or.push({
                _id: { $in: peerSupervisorIds },
                userType: UserType.SITE_SUPERVISOR,
            });
        }
        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $nin: [...exclude].map((id) => new Types.ObjectId(id)) },
            $or: or,
        };
        applySearch(match, options?.search);
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    }

    const map = new Map<string, ReturnType<typeof toContact>>();
    for (const u of users) {
        if (!isChatCapableUserType(u.userType)) continue;
        map.set(String(u._id), toContact(u));
    }
    let list = [...map.values()];
    if (options?.page && options?.limit) {
        const skip = (options.page - 1) * options.limit;
        list = list.slice(skip, skip + options.limit);
    }
    return list;
};

/** Validate member ids are eligible for this creator (excludes creator itself). */
export const validateGroupMemberIds = async (
    actor: ChatGroupActor,
    memberIds: string[]
): Promise<{ ok: true; members: ReturnType<typeof toContact>[] } | { ok: false; code: string }> => {
    const unique = [...new Set(memberIds.map(String).filter((id) => id && id !== String(actor._id)))];
    if (!unique.length) {
        return { ok: false, code: "chat.group_min_members" };
    }
    for (const id of unique) {
        if (!Types.ObjectId.isValid(id) || String(id).length !== 24) {
            return { ok: false, code: "chat.group_member_not_eligible" };
        }
    }
    const eligible = await listGroupEligibleContacts(actor, { excludeIds: [] });
    const eligibleSet = new Set(eligible.map((c) => c._id));
    const members: ReturnType<typeof toContact>[] = [];
    for (const id of unique) {
        if (!eligibleSet.has(id)) {
            return { ok: false, code: "chat.group_member_not_eligible" };
        }
        const contact = eligible.find((c) => c._id === id);
        if (contact) members.push(contact);
    }
    return { ok: true, members };
};

export const getActiveGroupMemberIds = async (groupId: string | Types.ObjectId): Promise<string[]> => {
    const rows = await Inbox.find({
        to: new Types.ObjectId(String(groupId)),
        conversationType: ConversationType.GROUP,
        deletedAt: null,
    })
        .select("from")
        .lean();
    return rows.map((r) => String(r.from));
};

export const getActiveGroupCommonIdsForUser = async (userId: string): Promise<string[]> => {
    const rows = await Inbox.find({
        from: new Types.ObjectId(userId),
        conversationType: ConversationType.GROUP,
        deletedAt: null,
    })
        .select("commonId")
        .lean();
    return rows.map((r) => r.commonId).filter(Boolean);
};

export const isActiveGroupMember = async (
    groupId: string | Types.ObjectId,
    userId: string
): Promise<boolean> => {
    const row = await Inbox.findOne({
        to: new Types.ObjectId(String(groupId)),
        from: new Types.ObjectId(userId),
        conversationType: ConversationType.GROUP,
        deletedAt: null,
    })
        .select("_id")
        .lean();
    return Boolean(row);
};

export const populateGroupMeta = async (groupId: string | Types.ObjectId) => {
    const group = await ChatGroup.findOne({
        _id: groupId,
        isDeleted: false,
    })
        .select("_id name image description createdBy companyId commonId")
        .lean();
    if (!group) return null;
    const memberIds = await getActiveGroupMemberIds(group._id);
    return {
        _id: String(group._id),
        name: group.name ?? "",
        image: group.image ?? null,
        description: group.description ?? null,
        createdBy: String(group.createdBy),
        companyId: group.companyId ? String(group.companyId) : null,
        commonId: group.commonId,
        memberCount: memberIds.length,
        memberIds,
    };
};
