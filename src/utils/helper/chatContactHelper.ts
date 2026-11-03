import mongoose, { Types } from "mongoose";
import { User } from "../../models/userModel";
import { UserType } from "../enum";
import { getActiveSiteForGuard } from "./supportTicketHelper";
import {
    getSiteSupervisorAssignedSiteIds,
    getSiteSupervisorUserIdsForSite,
} from "./siteSupervisorHelper";

const CHAT_CAPABLE_TYPES = [
    UserType.ADMIN,
    UserType.SUB_ADMIN,
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.GUARD,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
];

export const isChatCapableUserType = (userType: number) => CHAT_CAPABLE_TYPES.includes(userType);

const baseUserSelect = "_id name email mobile profileImage userType companyId isActive";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const searchRegex = (search?: string) => {
    const term = search?.trim();
    if (!term) return null;
    return { $regex: escapeRegex(term), $options: "i" };
};

const matchesSearchText = (
    user: { name?: string; email?: string; mobile?: string },
    search?: string
) => {
    const term = search?.trim().toLowerCase();
    if (!term) return true;
    return [user.name, user.email, user.mobile].some((value) =>
        String(value ?? "").toLowerCase().includes(term)
    );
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

async function companyScopedUsers(
    companyId: string,
    userTypes: number[],
    excludeUserId: string,
    search?: string,
    extraMatch: Record<string, unknown> = {}
) {
    const match: Record<string, unknown> = {
        isDeleted: 0,
        isActive: 1,
        userType: { $in: userTypes },
        _id: { $ne: new Types.ObjectId(excludeUserId) },
        ...extraMatch,
    };
    if (userTypes.includes(UserType.COMPANY)) {
        match.$or = [
            { _id: new Types.ObjectId(companyId), userType: UserType.COMPANY },
            {
                companyId: new Types.ObjectId(companyId),
                userType: { $in: userTypes.filter((t) => t !== UserType.COMPANY) },
            },
        ];
        delete match.userType;
        delete match._id;
        match.$and = [
            { _id: { $ne: new Types.ObjectId(excludeUserId) } },
            {
                $or: match.$or,
            },
        ];
        delete match.$or;
    } else {
        match.companyId = new Types.ObjectId(companyId);
    }

    const rx = searchRegex(search);
    if (rx) {
        const searchOr = [{ name: rx }, { email: rx }, { mobile: rx }];
        if (match.$and) {
            (match.$and as unknown[]).push({ $or: searchOr });
        } else {
            match.$or = searchOr;
        }
    }

    return User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
}

/** Shared Site Management ids between two site supervisors (stable sorted strings). */
export const getSharedSiteIdsBetweenSupervisors = async (
    supervisorUserIdA: string,
    supervisorUserIdB: string,
    companyId?: string | null
): Promise<string[]> => {
    const [sitesA, sitesB] = await Promise.all([
        getSiteSupervisorAssignedSiteIds(supervisorUserIdA, companyId),
        getSiteSupervisorAssignedSiteIds(supervisorUserIdB, companyId),
    ]);
    const setB = new Set(sitesB.map((id) => String(id)));
    return sitesA
        .map((id) => String(id))
        .filter((id) => setB.has(id))
        .sort();
};

/**
 * Resolve a Site Management id for SS↔SS scoping (one shared assigned site),
 * or null when they do not share any site.
 */
export const resolveSsSsContextSiteId = async (
    userA: { _id: string; userType: number },
    userB: { _id: string; userType: number },
    companyId?: string | null
): Promise<string | null> => {
    if (
        userA.userType !== UserType.SITE_SUPERVISOR ||
        userB.userType !== UserType.SITE_SUPERVISOR
    ) {
        return null;
    }
    const shared = await getSharedSiteIdsBetweenSupervisors(userA._id, userB._id, companyId);
    return shared[0] ?? null;
};

/** Peer site supervisor user ids that share at least one assigned site with me. */
export const getPeerSiteSupervisorIdsOnSharedSites = async (
    meId: string,
    companyId: string,
    siteIds: Types.ObjectId[]
): Promise<Types.ObjectId[]> => {
    if (!siteIds.length) return [];
    const { SiteSupervisor } = await import("../../models/siteSupervisorModel");
    const profiles = await SiteSupervisor.find({
        companyId: new Types.ObjectId(companyId),
        siteManagementIds: { $in: siteIds },
        user: { $ne: new Types.ObjectId(meId) },
    })
        .select("user")
        .lean();
    const peerIdSet = new Set(
        profiles.map((p) => String(p.user)).filter((id) => Types.ObjectId.isValid(id))
    );
    return [...peerIdSet].map((id) => new Types.ObjectId(id));
};

/** Resolve Site Management id for Guard↔SM/SS scoping, or null if not applicable. */
export const resolveGuardSmSsContextSiteId = async (
    userA: { _id: string; userType: number },
    userB: { _id: string; userType: number }
): Promise<string | null> => {
    const isGuardSmSsPair =
        (userA.userType === UserType.GUARD &&
            [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userB.userType)) ||
        (userB.userType === UserType.GUARD &&
            [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userA.userType));
    if (!isGuardSmSsPair) return null;

    const guardId = userA.userType === UserType.GUARD ? userA._id : userB._id;
    const peer = userA.userType === UserType.GUARD ? userB : userA;
    const site = await getActiveSiteForGuard(guardId);
    if (!site?._id) return null;

    if (peer.userType === UserType.SITE_MANAGEMENT) {
        return String(peer._id) === String(site._id) ? String(site._id) : null;
    }

    // Site supervisor must be assigned to guard's site
    const assigned = await getSiteSupervisorAssignedSiteIds(peer._id);
    const ok = assigned.some((id) => String(id) === String(site._id));
    return ok ? String(site._id) : null;
};

export const canUsersChat = async (
    me: { _id: string; userType: number; companyId?: string | null },
    peerId: string
): Promise<{ allowed: boolean; peer?: ReturnType<typeof toContact>; contextSiteId?: string | null }> => {
    const peer = await User.findOne({
        _id: peerId,
        isDeleted: 0,
        isActive: 1,
    })
        .select(baseUserSelect)
        .lean();
    if (!peer || !isChatCapableUserType(peer.userType)) {
        return { allowed: false };
    }
    if (String(peer._id) === String(me._id)) {
        return { allowed: false };
    }

    const contacts = await listChatContactUsers(me, { peerIdOnly: String(peer._id) });
    const found = contacts.find((c) => c._id === String(peer._id));
    if (!found) return { allowed: false };

    const meRef = { _id: String(me._id), userType: me.userType };
    const peerRef = { _id: String(peer._id), userType: peer.userType };

    const isSsSs =
        me.userType === UserType.SITE_SUPERVISOR && peer.userType === UserType.SITE_SUPERVISOR;
    const companyIdForSs =
        me.userType === UserType.COMPANY
            ? String(me._id)
            : me.companyId
              ? String(me.companyId)
              : peer.companyId
                ? String(peer.companyId)
                : null;

    const contextSiteId = isSsSs
        ? await resolveSsSsContextSiteId(meRef, peerRef, companyIdForSs)
        : await resolveGuardSmSsContextSiteId(meRef, peerRef);

    // Guard↔SM/SS and SS↔SS must have a valid shared site context
    const needsSite =
        isSsSs ||
        (me.userType === UserType.GUARD &&
            [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(peer.userType)) ||
        (peer.userType === UserType.GUARD &&
            [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(me.userType));
    if (needsSite && !contextSiteId) {
        return { allowed: false };
    }

    return { allowed: true, peer: toContact(peer), contextSiteId };
};

export const listChatContactUsers = async (
    me: { _id: string; userType: number; companyId?: string | null },
    options?: { search?: string; page?: number; limit?: number; peerIdOnly?: string }
) => {
    const search = options?.search;
    const peerIdOnly = options?.peerIdOnly;
    let users: Awaited<ReturnType<typeof User.find>> = [] as any;

    const meId = String(me._id);
    const companyId =
        me.userType === UserType.COMPANY
            ? meId
            : me.companyId
              ? String(me.companyId)
              : null;

    if (me.userType === UserType.GUARD) {
        if (!companyId) return [];
        const site = await getActiveSiteForGuard(meId);
        const siteId = site?._id ? String(site._id) : null;
        const sameSiteGuardIds: Types.ObjectId[] = [];
        if (siteId) {
            const { Guard } = await import("../../models/guardModel");
            const guards = await Guard.find({
                siteManagementId: new Types.ObjectId(siteId),
                user: { $ne: new Types.ObjectId(meId) },
            })
                .select("user")
                .lean();
            sameSiteGuardIds.push(...guards.map((g) => new Types.ObjectId(String(g.user))));
        }
        const supervisorIds = siteId
            ? await getSiteSupervisorUserIdsForSite(siteId, companyId)
            : [];

        const or: Record<string, unknown>[] = [
            {
                companyId: new Types.ObjectId(companyId),
                userType: { $in: [UserType.COMPANY_ROLE] },
            },
            { _id: new Types.ObjectId(companyId), userType: UserType.COMPANY },
        ];
        if (siteId) {
            or.push({ _id: new Types.ObjectId(siteId), userType: UserType.SITE_MANAGEMENT });
        }
        if (supervisorIds.length) {
            or.push({ _id: { $in: supervisorIds }, userType: UserType.SITE_SUPERVISOR });
        }
        if (sameSiteGuardIds.length) {
            or.push({ _id: { $in: sameSiteGuardIds }, userType: UserType.GUARD });
        }

        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $ne: new Types.ObjectId(meId) },
            $or: or,
        };
        if (peerIdOnly) {
            match._id = new Types.ObjectId(peerIdOnly);
        }
        const rx = searchRegex(search);
        if (rx) {
            match.$and = [{ $or: or }, { $or: [{ name: rx }, { email: rx }, { mobile: rx }] }];
            delete match.$or;
        }
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (me.userType === UserType.SITE_MANAGEMENT) {
        if (!companyId) return [];
        const { Guard } = await import("../../models/guardModel");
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
            _id: { $ne: new Types.ObjectId(meId) },
            $or: or,
        };
        if (peerIdOnly) match._id = new Types.ObjectId(peerIdOnly);
        const rx = searchRegex(search);
        if (rx) {
            match.$and = [{ $or: or }, { $or: [{ name: rx }, { email: rx }, { mobile: rx }] }];
            delete match.$or;
        }
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (me.userType === UserType.SITE_SUPERVISOR) {
        if (!companyId) return [];
        const siteIds = await getSiteSupervisorAssignedSiteIds(meId, companyId);
        const { Guard } = await import("../../models/guardModel");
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
            _id: { $ne: new Types.ObjectId(meId) },
            $or: or,
        };
        if (peerIdOnly) match._id = new Types.ObjectId(peerIdOnly);
        const rx = searchRegex(search);
        if (rx) {
            match.$and = [{ $or: or }, { $or: [{ name: rx }, { email: rx }, { mobile: rx }] }];
            delete match.$or;
        }
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    } else if (me.userType === UserType.COMPANY || me.userType === UserType.COMPANY_ROLE) {
        if (!companyId) return [];
        users = (await companyScopedUsers(
            companyId,
            [
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
            ],
            meId,
            search
        )) as any;
        // Company role should also see company owner; company sees company roles already
        if (me.userType === UserType.COMPANY_ROLE) {
            const companyUser = await User.findOne({
                _id: companyId,
                userType: UserType.COMPANY,
                isDeleted: 0,
            })
                .select(baseUserSelect)
                .lean();
            if (companyUser && matchesSearchText(companyUser, search)) {
                users = [...users, companyUser] as any;
            }
        }
        const adminMatch: Record<string, unknown> = {
            userType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] },
            isDeleted: 0,
            isActive: 1,
            _id: { $ne: new Types.ObjectId(meId) },
        };
        const adminRx = searchRegex(search);
        if (adminRx) {
            adminMatch.$or = [{ name: adminRx }, { email: adminRx }, { mobile: adminRx }];
        }
        const admins = await User.find(adminMatch).select(baseUserSelect).lean();
        users = [...users, ...admins] as any;
        if (peerIdOnly) {
            users = (users as any[]).filter((u) => String(u._id) === peerIdOnly) as any;
        }
    } else if (me.userType === UserType.ADMIN || me.userType === UserType.SUB_ADMIN) {
        const match: Record<string, unknown> = {
            isDeleted: 0,
            isActive: 1,
            _id: { $ne: new Types.ObjectId(meId) },
            userType: {
                $in:
                    me.userType === UserType.ADMIN
                        ? [UserType.COMPANY, UserType.SUB_ADMIN]
                        : [UserType.COMPANY, UserType.ADMIN],
            },
        };
        if (peerIdOnly) match._id = new Types.ObjectId(peerIdOnly);
        const rx = searchRegex(search);
        if (rx) {
            match.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
        }
        users = await User.find(match).select(baseUserSelect).sort({ name: 1 }).lean();
    }

    // Dedupe
    const map = new Map<string, ReturnType<typeof toContact>>();
    for (const u of users as any[]) {
        map.set(String(u._id), toContact(u));
    }
    let list = [...map.values()];
    if (options?.page && options?.limit) {
        const skip = (options.page - 1) * options.limit;
        list = list.slice(skip, skip + options.limit);
    }
    return list;
};
