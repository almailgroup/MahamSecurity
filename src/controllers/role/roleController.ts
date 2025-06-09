import { Request, Response } from "express";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { createUserActivity as adminActivity, getCompanyId, getSuperAdminId } from "../../utils/helper/userHelper";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { describeStatusChanges, getDifferencesStatus, getDifferencesValue } from "../../utils/helper/diffHelper";
import { UserPayload } from "../../utils/interface/user";
import { RolePermissionType, UserType } from "../../utils/enum";


async function addRole(req: Request, res: Response) {
    try {
        const { roleName, permissionIds } = req.body;
        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);
        let userId = "";
        let expectedPermissionType = 0;

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString();
            expectedPermissionType = RolePermissionType.ADMIN;
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString();
            expectedPermissionType = RolePermissionType.COMPANY;
        }

        const permissions = await Permission.find({
            _id: { $in: permissionIds },
            type: expectedPermissionType,
            isDeleted: 0
        });

        if (permissions.length !== permissionIds.length) {
            return throwError("role.invalid_permission_type", StatusCodes.BAD_REQUEST);
        }

        await Role.create({ userId, roleName, permissionIds });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.role_created");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function listRole(req: Request, res: Response) {
    try {
        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);
        let userId = "";
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString();
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString();
        }

        const isAll = parseInt(req.query.isAll as string);
        const query: any = { isDeleted: 0, userId };
        if (isAll === 1) {
            const roleList = await Role.find({ isDeleted: 0, status: 1 }).select("roleName");
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.Roles_retrieved", roleList);
        }
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;
        const status = req.query.status ? parseInt(req.query.status as string) : undefined;
        if (search) {
            const trimmedSearch = search.trim();
            const regex = new RegExp(trimmedSearch, "i");
            query.$or = [{ roleName: regex }];
        }
        if (status !== undefined) {
            query.status = status;
        }
        const roleList = await Role.find(query)
            .select("_id roleName permissionIds status")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const totalDocuments = await Role.countDocuments(query);
        return res.json(await preparePaginationResponse(StatusCodes.OK, req, res, roleList, {
            total: totalDocuments,
            page: page || 1,
            limit: limit || totalDocuments,
        }));
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function getRoleDetail(req: Request, res: Response) {
    try {
        const { id } = req.query;
        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);

        let userId = "";
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString();
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString();
        }

        const admin = await User.findById(req.user._id);
        const roleId = id || admin?.roleId;

        const getRole = await Role.findOne({
            _id: roleId,
            isDeleted: 0,
            userId,
        }).select("_id roleName permissionIds status");

        if (!getRole) {
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "role.Role_not_found",
                { hasSubAdmin: admin?.hasSubAdmin, allPermission: [] }
            );
        }

        const permissions = await Permission.find({
            _id: { $in: getRole.permissionIds },
        }).select("permissionName");

        const roleWithPermissions = {
            _id: getRole._id,
            roleName: getRole.roleName,
            status: getRole.status,
            permissions,
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "role.Role_detail",
            { hasSubAdmin: admin?.hasSubAdmin, allPermission: roleWithPermissions }
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function editRole(req: Request, res: Response) {
    try {
        const { id, roleName, permissionIds } = req.body;
        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);
        let userId = "";
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString()
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString()
        }
        const isAvailable = await Role.findOne({ _id: id, userId, isDeleted: 0 });
        if (!isAvailable) {
            return throwError("role.role_not_found", StatusCodes.NOT_FOUND);
        }
        const updatedRole = await Role.findOneAndUpdate(
            { _id: id, isDeleted: 0 },
            { roleName, permissionIds },
            { new: true }
        ).select('roleName permissionIds');
        const differences = await getDifferencesValue(isAvailable, updatedRole);
        if (Object.keys(differences).length !== 0) {
            let description;
            if (differences.permissionIds) description = `role "${roleName}" permission updated `
            if (differences.roleName) description = `role name changed from "${isAvailable.roleName}" to "${roleName}"`
            if (differences.roleName && differences.permissionIds) description = `role permission updated and role name changed from "${isAvailable.roleName}" to "${roleName}"`
            // await adminActivity(adminId, "role.role_edit", description);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.role_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function updateRoleStatus(req: Request, res: Response) {
    try {
        const { id } = req.query;
        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);
        let userId = "";

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString();
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString();
        }

        if (!id) {
            return throwError("role.role_id_required", StatusCodes.BAD_REQUEST);
        }

        const role = await Role.findOne({ _id: id, isDeleted: 0, userId });
        if (!role) {
            return throwError("role.Role_not_found", StatusCodes.NOT_FOUND);
        }

        const oldStatus = { status: role.status };
        role.status = role.status === 1 ? 2 : 1;
        await role.save();

        const differences = await getDifferencesStatus(oldStatus, role);
        if (Object.keys(differences).length !== 0) {
            const description = describeStatusChanges(differences);
            const title = "role.role_status_updated";
            await adminActivity(req.user._id, title, description);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.role_status_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function deleteRole(req: Request, res: Response) {
    try {
        const { id } = req.query;
        if (!id) return throwError("role.role_id_required", StatusCodes.BAD_REQUEST);

        const { userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const adminId = await getSuperAdminId(req);
        let userId = "";

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            userId = adminId.toString();
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            userId = companyId.toString();
        }

        const adminsWithRole = await User.findOne({ roleId: id });
        if (adminsWithRole) {
            return throwError("role.role_already_assign", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const role = await Role.findOne({ _id: id, userId });
        if (!role) return throwError("role.Role_not_found", StatusCodes.NOT_FOUND);
        if (role.isDeleted === 1) {
            return await prepareErrorResponse(req, res, "role.Role_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        role.isDeleted = 1;
        await role.save();

        await adminActivity(req.user._id, "role.role_delete", `role "${role.roleName}" deleted successfully`);
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.role_deleted");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export default {
    addRole,
    listRole,
    getRoleDetail,
    editRole,
    updateRoleStatus,
    deleteRole,
};
