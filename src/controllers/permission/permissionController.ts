import { Request, Response } from "express";
import { Permission } from "../../models/permissionModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../../utils/interface/user";
import { UserType } from "../../utils/enum";
import { ensureAssetPermissions } from "../../utils/helper/assetHelper";

async function addPermission(req: Request, res: Response) {
    try {
        const {
            permissionName,
            moduleName_en,
            moduleName_ar,
            moduleName_hi,
            moduleName_ur,
            type,
            showName_en,
            showName_ar,
            showName_hi,
            showName_ur,
        } =
            req.body;
        // await adminActivity(adminId, "permission.permission_add", "permission.permission_success(permissionName)");
        await Permission.create({
            type,
            permissionName,
            en: {
                showName: showName_en || "",
                moduleName: moduleName_en || "",
            },
            ar: {
                showName: showName_ar || "",
                moduleName: moduleName_ar || "",
            },
            hi: {
                showName: showName_hi || "",
                moduleName: moduleName_hi || "",
            },
            ur: {
                showName: showName_ur || "",
                moduleName: moduleName_ur || "",
            },
        });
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

// export const bulkAddPermissions = async (req: Request, res: Response) => {
//     try {
//         // Optional: prevent duplicate permissionName entries
//         const existing = await Permission.find({ permissionName: { $in: companyPermissions.map(p => p.permissionName) } }).lean();
//         const existingNames = new Set(existing.map(e => e.permissionName));
//         const toInsert = companyPermissions.filter(p => !existingNames.has(p.permissionName));

//         if (toInsert.length === 0) return await prepareSuccessResponse(StatusCodes.OK, req, res, "All permissions already exist.");
//         await Permission.insertMany(toInsert);
//         return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "Permissions inserted successfully.");
//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };

async function listPermission(req: Request, res: Response) {
    try {
        const { userType } = req.user as UserPayload;
        let type = 0;

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            type = 1;
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            type = 2;
            await ensureAssetPermissions();
        }

        const lang: any = req.headers.lang || "en";

        // Fetch permissions
        const permissions = await Permission.find({ status: 1, type, isDeleted: 0 }).select(
            "_id permissionName en ar hi ur"
        );

        // Map permissions to include localized showName
        const mappedPermissions = permissions.map((permission) => ({
            _id: permission._id,
            permissionName: permission.permissionName,
            showName:
                lang === "ar"
                    ? permission.ar.showName
                    : lang === "hi"
                        ? permission.hi.showName
                        : lang === "ur"
                            ? permission.ur.showName
                            : permission.en.showName,
            moduleName:
                lang === "ar"
                    ? permission.ar.moduleName
                    : lang === "hi"
                        ? permission.hi.moduleName
                        : lang === "ur"
                            ? permission.ur.moduleName
                            : permission.en.moduleName,
        }));

        // Group by moduleName
        const groupedPermissions: Record<string, any[]> = {};
        mappedPermissions.forEach((permission) => {
            const module_name = permission.moduleName;
            if (!groupedPermissions[module_name]) {
                groupedPermissions[module_name] = [];
            }
            groupedPermissions[module_name].push(permission);
        });

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "permission.Permission_list",
            groupedPermissions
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

async function editPermission(req: Request, res: Response) {
    try {
        const {
            id,
            permissionName,
            showName_en,
            showName_ar,
            showName_hi,
            showName_ur,
            moduleName_en,
            moduleName_ar,
            moduleName_hi,
            moduleName_ur,
        } = req.body;
        const { userType } = req.user as UserPayload;
        let type = 0;

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            type = 1;
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            type = 2;
        }
        const permissions = await Permission.findOne({ _id: id, type }).select(
            "permissionName showName moduleName"
        );
        if (!permissions) return throwError("permission.Permission_not_found", StatusCodes.NOT_FOUND);
        // if (existingPermission) { return throwError("permission.Permission_name_already_exists", StatusCodes.CONFLICT) }
        await Permission.findOneAndUpdate(
            { _id: id },
            {
                permissionName,
                en: {
                    showName: showName_en || "",
                    moduleName: moduleName_en || "",
                },
                ar: {
                    showName: showName_ar || "",
                    moduleName: moduleName_ar || "",
                },
                hi: {
                    showName: showName_hi || "",
                    moduleName: moduleName_hi || "",
                },
                ur: {
                    showName: showName_ur || "",
                    moduleName: moduleName_ur || "",
                },
            },
            { new: true }
        ).select("permissionName showName moduleName");
        // const differences = await getDifferencesValue(permissions, updatedPermission);
        // if (Object.keys(differences).length !== 0) {
        //     const description = describeChanges(differences);
        //     const title = "permission.permission_edit";
        //     // await adminActivity(adminId, title, description);
        // }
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
        let type = 0;

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            type = 1;
        }
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            type = 2;
        }

        const permission = await Permission.findOne({ _id: id });
        if (!permission) {
            return throwError("permission.Permission_not_found", StatusCodes.NOT_FOUND);
        }
        permission.isDeleted = 1;
        permission.save();
        // await adminActivity(req.user._id, "permission.permission_delete", `permission.permission_delete_success(${permission.permissionName})`);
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
    editPermission,
    deletePermission,
};
