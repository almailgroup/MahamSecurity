import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { complain } from "../../models/complainModel";
import { SupportTicket } from "../../models/supportTicketModel";
import { User } from "../../models/userModel";
import { ComplainType, UserType } from "../enum";
import { throwError } from "../handler/errorHandler";
import { getCompanyRolesForComplain, getAllCompanyRolesForComplainCreate, validateComplainRole } from "./complainHelper";
import {
    getSiteSupervisorAssignedSiteIds,
    getSiteSupervisorUserIdsForSite,
} from "./siteSupervisorHelper";
import {
    getActiveSiteForGuard,
    getAdminRolesForTicket,
    getCompanyRolesForTicket,
    validateAdminRole,
    validateCompanyRole,
} from "./supportTicketHelper";

export type SupportRoleCommonModule = "complain" | "support" | "incident-reports";
export type SupportRoleCommonListType = "target" | "assign";

const getCompanyRolesForIncidentReport = async (companyId: string) => {
    const requiredPermissions = [
        "incident_report_list",
        "incident_report_add_edit_responce",
    ];

    const { Permission } = await import("../../models/permissionModel");
    const { Role } = await import("../../models/roleModel");

    const incidentPermissions = await Permission.find({
        permissionName: { $in: requiredPermissions },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    const incidentPermissionIds = incidentPermissions.map(p => p._id.toString());

    const roles = await Role.find({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    })
        .select("_id roleName permissionIds")
        .sort({ roleName: 1 })
        .lean();

    return roles.map((role) => {
        const rolePermissionIds = (role.permissionIds || []).map((id: any) => id.toString());
        const hasIncidentReportPermission = incidentPermissions.length === requiredPermissions.length &&
            incidentPermissionIds.every(id => rolePermissionIds.includes(id));

        return {
            _id: role._id.toString(),
            roleName: role.roleName,
            hasIncidentReportPermission,
        };
    });
};

export const getSupportRoleCommonRoles = async (
    ownerId: string,
    module: SupportRoleCommonModule,
    listType: SupportRoleCommonListType = "assign",
    forAdminSupport = false
) => {
    if (module === "complain") {
        // Add/create: show all active company roles (no permission filter).
        // Assign/approve: only roles with complaint list + reply permissions.
        if (listType === "target") {
            return getAllCompanyRolesForComplainCreate(ownerId);
        }
        return getCompanyRolesForComplain(ownerId);
    }
    if (module === "incident-reports") {
        return getCompanyRolesForIncidentReport(ownerId);
    }
    if (forAdminSupport) {
        return getAdminRolesForTicket(ownerId);
    }
    return getCompanyRolesForTicket(ownerId);
};

export const validateSupportRoleCommonRole = async (
    ownerId: string,
    module: SupportRoleCommonModule,
    roleId: string,
    forAdminSupport = false
) => {
    if (module === "complain") {
        return validateComplainRole(roleId, ownerId);
    }
    const role = forAdminSupport
        ? await validateAdminRole(roleId, ownerId)
        : await validateCompanyRole(roleId, ownerId);
    if (!role) {
        throwError("support.invalid_assigned_role", StatusCodes.BAD_REQUEST);
    }
    return role;
};

export const getSupportRoleCommonRoleUsers = async (
    ownerId: string,
    module: SupportRoleCommonModule,
    roleId: string,
    forAdminSupport = false
) => {
    await validateSupportRoleCommonRole(ownerId, module, roleId, forAdminSupport);
    return User.find({
        companyId: ownerId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
        userType: forAdminSupport ? UserType.SUB_ADMIN : UserType.COMPANY_ROLE,
    })
        .select("_id name email mobile profileImage")
        .sort({ name: 1 })
        .lean();
};

export const validateSupportRoleCommonAssignToUserIds = async (
    module: SupportRoleCommonModule,
    userIds: string[] | undefined,
    roleId: string,
    companyId: string
) => {
    if (!userIds?.length) return [];
    const validUsers = await User.find({
        _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) },
        companyId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
        userType: UserType.COMPANY_ROLE,
    }).select("_id");

    if (validUsers.length !== userIds.length) {
        throwError(
            module === "complain" ? "complain.invalid_assigned_users" : "support.invalid_assigned_users",
            StatusCodes.BAD_REQUEST
        );
    }
    return validUsers.map((u) => u._id);
};

const resolveSiteFromDefaultSiteManagementId = async (
    defaultSiteManagementId: mongoose.Types.ObjectId | string | null | undefined
) => {
    if (!defaultSiteManagementId) return null;

    const siteUser = await User.findOne({
        _id: defaultSiteManagementId,
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
        isActive: 1,
    })
        .select("_id name")
        .lean();

    if (!siteUser) return null;

    return { _id: siteUser._id.toString(), name: siteUser.name ?? "" };
};

const resolveSitesFromSiteManagementIds = async (
    siteManagementIds: Array<mongoose.Types.ObjectId | string>
) => {
    const uniqueIds = [
        ...new Set(siteManagementIds.map((id) => String(id)).filter((id) => mongoose.Types.ObjectId.isValid(id))),
    ];
    if (!uniqueIds.length) return [];

    const siteUsers = await User.find({
        _id: { $in: uniqueIds.map((id) => new mongoose.Types.ObjectId(id)) },
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
        isActive: 1,
    })
        .select("_id name")
        .lean();

    const byId = new Map(siteUsers.map((u) => [u._id.toString(), u.name ?? ""]));
    return uniqueIds
        .filter((id) => byId.has(id))
        .map((id) => ({ _id: id, name: byId.get(id) ?? "" }));
};

const resolveSupervisorsForSite = async (
    siteManagementId: string,
    companyId?: string
) => {
    const supervisorIds = await getSiteSupervisorUserIdsForSite(siteManagementId, companyId);
    const uniqueIds = [...new Set(supervisorIds.map((id) => String(id)))];
    if (!uniqueIds.length) return [];

    const supervisors = await User.find({
        _id: { $in: uniqueIds.map((id) => new mongoose.Types.ObjectId(id)) },
        userType: UserType.SITE_SUPERVISOR,
        isDeleted: 0,
        isActive: 1,
    })
        .select("_id name")
        .lean();

    const byId = new Map(supervisors.map((u) => [u._id.toString(), u.name ?? ""]));
    return uniqueIds
        .filter((id) => byId.has(id))
        .map((id) => ({ _id: id, name: byId.get(id) ?? "" }));
};

export const resolveGuardDefaultSiteFromTicket = async (ticketId: string, companyId?: string) => {
    if (!ticketId || !mongoose.Types.ObjectId.isValid(ticketId)) {
        throwError("support.Invalid_ticket_id", StatusCodes.BAD_REQUEST);
    }

    const findTicket = await SupportTicket.findOne({
        _id: ticketId,
        isDeleted: 0,
    });

    if (!findTicket) {
        throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
    }

    if (companyId) {
        const ticketUser = await User.findById(findTicket.userId).select("companyId").lean();
        if (ticketUser?.companyId?.toString() !== companyId) {
            throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
        }
    }

    if (findTicket.userType === UserType.SITE_SUPERVISOR) {
        const siteIds = await getSiteSupervisorAssignedSiteIds(
            findTicket.userId,
            companyId ?? undefined
        );
        const sites = await resolveSitesFromSiteManagementIds(siteIds);
        if (!sites.length) {
            throwError("support.no_assigned_site_for_site_supervisor", StatusCodes.BAD_REQUEST);
        }
        return { ...sites[0], sites };
    }

    if (findTicket.userType !== UserType.GUARD) {
        throwError("support.guard_site_default_not_applicable", StatusCodes.BAD_REQUEST);
    }

    let defaultSite = await resolveSiteFromDefaultSiteManagementId(
        findTicket.defaultSiteManagementId ? String(findTicket.defaultSiteManagementId) : null
    );

    if (!defaultSite) {
        defaultSite = await getActiveSiteForGuard(findTicket.userId.toString());
    }

    if (!defaultSite) {
        throwError("support.no_active_site_for_guard", StatusCodes.BAD_REQUEST);
    }

    const supervisors = await resolveSupervisorsForSite(
        defaultSite._id,
        companyId ?? undefined
    );

    return { ...defaultSite, supervisors };
};

export const resolveGuardDefaultSiteFromComplain = async (complainId: string, companyId?: string) => {
    if (!complainId || !mongoose.Types.ObjectId.isValid(complainId)) {
        throwError("complain.Invalid_complaint_id", StatusCodes.BAD_REQUEST);
    }

    const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 });
    if (!existingComplain) {
        throwError("complain.Complaint_not_found", StatusCodes.NOT_FOUND);
    }

    if (companyId) {
        const resolvedCompanyId =
            existingComplain.companyId?.toString() ??
            (await User.findById(existingComplain.userId).select("companyId").lean())?.companyId?.toString();
        if (!resolvedCompanyId || resolvedCompanyId !== companyId) {
            throwError("complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }
    }

    if (existingComplain.complainType === ComplainType.SITE_SUPERVISOR) {
        const siteIds = await getSiteSupervisorAssignedSiteIds(
            existingComplain.userId,
            companyId ?? existingComplain.companyId?.toString()
        );
        const sites = await resolveSitesFromSiteManagementIds(siteIds);
        if (!sites.length) {
            throwError("complain.no_assigned_site_for_site_supervisor", StatusCodes.BAD_REQUEST);
        }
        return { ...sites[0], sites };
    }

    if (existingComplain.complainType !== ComplainType.GUARD) {
        throwError("complain.guard_site_default_not_applicable", StatusCodes.BAD_REQUEST);
    }

    const defaultSite = await getActiveSiteForGuard(existingComplain.userId.toString());
    if (!defaultSite) {
        throwError("complain.no_active_site_for_guard", StatusCodes.BAD_REQUEST);
    }

    const supervisors = await resolveSupervisorsForSite(
        defaultSite._id,
        companyId ?? existingComplain.companyId?.toString()
    );

    return { ...defaultSite, supervisors };
};
