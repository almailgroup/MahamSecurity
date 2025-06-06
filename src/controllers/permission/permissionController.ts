import { Request, Response } from "express";
import { Permission } from "../../models/permissionModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { createUserActivity as adminActivity, getCompanyId, getSuperAdminId } from "../../utils/helper/userHelper";
import { getDifferencesValue, describeChanges } from "../../utils/helper/diffHelper";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../../utils/interface/user";
import { UserType } from "../../utils/enum";

async function addPermission(req: Request, res: Response) {
    try {
        const { permissionName, showName, moduleName } = req.body;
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
        // await adminActivity(adminId, "permission.permission_add", "permission.permission_success(permissionName)");
        await Permission.create({ userId,permissionName, showName, moduleName });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "permission.Permission_created");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function listPermission(req: Request, res: Response) {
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

        const permissions = await Permission.find({ status: 1, userId })
            .select("_id permissionName showName moduleName");

        const groupedPermissions: Record<string, any[]> = {};

        permissions.forEach(permission => {
            const module_name = permission.moduleName;
            if (!groupedPermissions[module_name]) {
                groupedPermissions[module_name] = [];
            }
            groupedPermissions[module_name].push(permission);
        });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "permission.Permission_list", groupedPermissions);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function getPermissionDetail(req: Request, res: Response) {
    try {
        const { id } = req.query;
        if (!id) return throwError("permission.Permission_id_required", StatusCodes.BAD_REQUEST);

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

        const getPermission = await Permission.findOne({
            _id: id,
            userId,
        }).select('_id permissionName showName moduleName status');

        if (!getPermission) {
            return throwError("permission.Permission_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "permission.Permission_detail", getPermission);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function editPermission(req: Request, res: Response) {
    try {
        const { id, permissionName, showName, moduleName } = req.body;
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
        const permissions = await Permission.findOne({ _id: id ,userId}).select('permissionName showName moduleName');
        if (!permissions) return throwError("permission.Permission_not_found", StatusCodes.NOT_FOUND);
        // if (existingPermission) { return throwError("permission.Permission_name_already_exists", StatusCodes.CONFLICT) }
        const updatedPermission = await Permission.findOneAndUpdate(
            { _id: id },
            { permissionName, showName, moduleName },
            { new: true }
        ).select('permissionName showName moduleName');
        const differences = await getDifferencesValue(permissions, updatedPermission);
        if (Object.keys(differences).length !== 0) {
            const description = describeChanges(differences);
            const title = "permission.permission_edit";
            // await adminActivity(adminId, title, description);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "permission.Permission_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function deletePermission(req: Request, res: Response) {
    try {
        const { id } = req.query;
        if (!id) {
            return throwError("permission.Permission_id_required", StatusCodes.BAD_REQUEST);
        }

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

        const permission = await Permission.findOneAndDelete({ _id: id, userId });
        if (!permission) {
            return throwError("permission.Permission_not_found", StatusCodes.NOT_FOUND);
        }

        await adminActivity(req.user._id, "permission.permission_delete", `permission.permission_delete_success(${permission.permissionName})`);
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "permission.Permission_deleted");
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
    addPermission,
    listPermission,
    getPermissionDetail,
    editPermission,
    deletePermission,
};
