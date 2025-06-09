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
import { UserType } from "../../utils/enum";
import { Types } from "mongoose";
import bcrypt from "bcrypt";
import mongoose from "mongoose";


async function addRole(req: Request, res: Response) {
  try {
    const { roleName, permissionIds } = req.body;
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
    // await adminActivity(adminId, "role.role_add", "role.role_add_success(roleName)");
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

export const createSubAdmin = async (req: Request, res: Response) => {
    try {
        const { roleName, roleId, email, password, name, mobile } = req.body;
        const { userType, _id: currentUserId } = req.user as UserPayload;

        let adminId: string;
        if (userType === UserType.ADMIN) {
            adminId = (await getSuperAdminId(req)).toString();
        } else if ([UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(userType)) {
            adminId = currentUserId.toString();
        }

        // Determine sub-user type to create
        let type = 0;
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            type = UserType.SUB_ADMIN; // 2
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            type = UserType.SUPERVISOR; // 4
        }

        // Enforce: Only use role created by the same user
        let role;
        if (roleId) {
            role = await Role.findOne({ _id: roleId, userId: adminId, isDeleted: 0 });
            if (!role) {
                return throwError("role.Role_not_found_or_not_owned", StatusCodes.FORBIDDEN);
            }
        } else {
            // Create new role under current user's ownership
            const newRole = await Role.create([{ userId: adminId, roleName, status: 1 }]);
            role = newRole[0];
        }

        // Create user
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUsers = await User.create([{
            name,
            email,
            mobile,
            password: hashedPassword,
            userType: type,
            roleId: role._id,
            companyId: adminId,
            isActive: 1,
            hasSubAdmin: false,
        }]);

        const user = newUsers[0];

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "role.sub_admin_created",
            {
                role: {
                    _id: role._id,
                    roleName: role.roleName,
                    status: role.status,
                },
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    mobile: user.mobile,
                    isActive: user.isActive,
                },
            }
        );
    } catch (error: any) {
        console.error("[createSubAdmin] Error:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const updateSubAdmin = async (req: Request, res: Response) => {
  try {
    const { roleName, roleId, email, password, name, mobile, id } = req.body;
    const { userType, _id: currentUserId } = req.user as UserPayload;

    if (!id) {
      return throwError("role.user_id_required", StatusCodes.BAD_REQUEST);
    }

    let adminId: string;
    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if ([UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(userType)) {
      adminId = currentUserId.toString();
    } else {
      return throwError("auth.unauthorized", StatusCodes.UNAUTHORIZED);
    }

    let type = 0;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      type = UserType.SUPERVISOR;
    }

    let user = await User.findOne({
      _id: id,
      userType: type,
      isDeleted: 0,
    });

    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }

    let role;
    if (roleId) {
      role = await Role.findOne({ _id: roleId, userId: adminId, isDeleted: 0 });
      if (!role) {
        return throwError("role.Role_not_found_or_not_owned", StatusCodes.FORBIDDEN);
      }
    } else {
      const newRole = await Role.create([{ userId: adminId, roleName, status: 1 }]);
      role = newRole[0];
      if (!role) {
        return throwError("role.Role_creation_failed", StatusCodes.INTERNAL_SERVER_ERROR);
      }
    }

    const updateData: any = {
      name,
      email,
      mobile,
      isActive: 1,
      roleId: role._id,
    };

    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    user = await User.findOneAndUpdate(
      { _id: id , userType: type, isDeleted: 0 },
      updateData,
      { new: true }
    );

    if (!user) {
      return throwError("role.sub_admin_update_failed", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.sub_admin_updated",
      {
        role: {
          _id: role._id,
          roleName: role.roleName,
          status: role.status,
        },
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          isActive: user.isActive,
        },
      }
    );
  } catch (error: any) {
    console.error("[updateSubAdmin] Error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};












async function getSubAdmin(req: Request, res: Response) {
  try {
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let adminId: string;

    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if (userType === UserType.SUB_ADMIN || userType === UserType.SUPERVISOR) {
      adminId = currentUserId.toString();
    }

    // Get pagination parameters
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;

    // Get search and status filters
    const search = req.query.search as string;
    const status = req.query.status ? parseInt(req.query.status as string) : undefined;

    // Build query for roles
    const roleQuery: any = {
      userId: adminId,
      isDeleted: 0
    };

    if (status !== undefined) {
      roleQuery.status = status;
    }

    if (search) {
      const trimmedSearch = search.trim();
      const regex = new RegExp(trimmedSearch, "i");
      roleQuery.$or = [{ roleName: regex }];
    }

    // Get roles with pagination
    const roles = await Role.find(roleQuery)
      .select("_id roleName permissionIds status")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(); // Use lean() to get plain JavaScript objects

    // Get total count for pagination
    const totalRoles = await Role.countDocuments(roleQuery);

    if (roles.length === 0) {
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "role.no_sub_admins_found",
        {
          roles: [],
          total: 0,
          page: page || 1,
          limit: limit || 0
        }
      );
    }

    // Get all role IDs
    const roleIds = roles.map(role => role._id);

    // Get all sub-admin users for these roles
    const users = await User.find({
      roleId: { $in: roleIds },
      userType: UserType.SUB_ADMIN,
      isDeleted: 0
    })
      .select("_id name email mobile isActive hasSubAdmin roleId")
      .lean(); // Use lean() to get plain JavaScript objects

    // Get all permissions for these roles
    const allPermissionIds = roles.reduce((acc: string[], role) => {
      const permissionIds = role.permissionIds.map(id => id.toString());
      return [...acc, ...permissionIds];
    }, []);

    const permissions = await Permission.find({
      _id: { $in: allPermissionIds }
    })
      .select("_id permissionName")
      .lean(); // Use lean() to get plain JavaScript objects

    // Create a map of permissions for quick lookup
    const permissionMap = new Map(permissions.map(p => [p._id.toString(), p.permissionName]));

    // Group users by role
    const rolesWithSubAdmins = roles.map(role => {
      const roleUsers = users.filter(user => user.roleId.toString() === role._id.toString());
      const rolePermissions = role.permissionIds.map(id => ({
        _id: id.toString(),
        permissionName: permissionMap.get(id.toString()) || null
      }));

      return {
        _id: role._id.toString(),
        roleName: role.roleName,
        status: role.status,
        permissions: rolePermissions,
        subAdmins: roleUsers.map(user => ({
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          isActive: user.isActive,
          hasSubAdmin: user.hasSubAdmin
        }))
      };
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.sub_admin_list_retrieved",
      {
        roles: rolesWithSubAdmins,
        pagination: {
          total: totalRoles,
          page: page || 1,
          limit: limit || totalRoles
        }
      }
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

export const deleteSubAdmin = async (req: Request, res: Response) => {
  try {
    const { id } = req.query as { id?: string };
    if (!id) {
      return throwError("role.role_id_required", StatusCodes.BAD_REQUEST);
    }

    const { userType, _id: currentUserId } = req.user as UserPayload;

    let adminId: string;
    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if ([UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(userType)) {
      adminId = currentUserId.toString();
    } else {
      return throwError("auth.unauthorized", StatusCodes.UNAUTHORIZED);
    }

    // Determine sub-user type for deletion consistency
    let type = 0;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      type = UserType.SUPERVISOR;
    }

    // Find the role (without isDeleted filter to check if already deleted)
    const role = await Role.findOne({ _id: id,userId: adminId, isDeleted: 0 });
    if (!role) {
      return throwError("role.Role_not_found", StatusCodes.NOT_FOUND);
    }
    if (role.isDeleted === 1) {
      return throwError("role.Role_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    // Find the associated user by roleId and userType
    const user = await User.findOne({ roleId: id, userType: type });
    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }
    if (user.isDeleted === 1) {
      return throwError("role.sub_admin_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    // Soft delete both role and user
    role.isDeleted = 1;
    await role.save();

    user.isDeleted = 1;
    await user.save();

    // Log the activity
    await adminActivity(
      req.user._id,
      "role.sub_admin_delete",
      `Sub-admin "${user.name}" with role "${role.roleName}" deleted successfully`
    );

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.sub_admin_deleted"
    );
  } catch (error: any) {
    console.error("[deleteSubAdmin] Error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};




export default {
  addRole,
  listRole,
  getRoleDetail,
  editRole,
  updateRoleStatus,
  deleteRole,
  createSubAdmin,
  getSubAdmin,
  deleteSubAdmin,
  updateSubAdmin
};
