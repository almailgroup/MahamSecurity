import { Request, Response } from "express";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import {
  createUserActivity as adminActivity,
  getCompanyId,
  getSuperAdminId,
} from "../../utils/helper/userHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import {
  describeStatusChanges,
  getDifferencesStatus,
  getDifferencesValue,
} from "../../utils/helper/diffHelper";
import { UserPayload } from "../../utils/interface/user";
import { RolePermissionType, UserType } from "../../utils/enum";
import bcrypt from "bcrypt";
import mongoose from "mongoose";

export async function getUserId(req: Request) {
  const { userType } = req.user as UserPayload;
  let userId = "";
  let expectedPermissionType = 0;
  if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
    userId = (await getSuperAdminId(req)).toString();
    expectedPermissionType = RolePermissionType.ADMIN;
  }
  if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
    userId = (await getCompanyId(req)).toString();
    expectedPermissionType = RolePermissionType.COMPANY;
  }
  return { userId, expectedPermissionType };
}

export async function addRole(req: Request, res: Response) {
  try {
    const { roleName, permissionIds } = req.body;
    const { userId, expectedPermissionType } = await getUserId(req);

    const permissions = await Permission.find({
      _id: { $in: permissionIds },
      type: expectedPermissionType,
      isDeleted: 0,
    });

    if (permissions.length !== permissionIds.length) {
      return throwError(
        "permission.Invalid_permission_ids",
        StatusCodes.BAD_REQUEST
      );
    }

    await Role.create({ userId, roleName, permissionIds });
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.role_created"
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

// List role
async function listRole(req: Request, res: Response) {
  try {
    const { userId } = await getUserId(req);

    const isAll = parseInt(req.query.isAll as string);
    if (isAll === 1) {
      const roleList = await Role.find({ isDeleted: 0, status: 1 }).select(
        "roleName"
      );
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "role.Roles_retrieved",
        roleList
      );
    }

    const query: any = { isDeleted: 0, userId };
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = req.query.search as string;
    const status = req.query.status
      ? parseInt(req.query.status as string)
      : undefined;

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
    return await preparePaginationResponse(StatusCodes.OK, req, res, roleList, {
      total: totalDocuments,
      page: page || 1,
      limit: limit || totalDocuments,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get role detail
async function getRoleDetail(req: Request, res: Response) {
  try {
    const { id } = req.query;
    const { userId, expectedPermissionType } = await getUserId(req);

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
      type: expectedPermissionType,
      isDeleted: 0,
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

// Edit role
async function editRole(req: Request, res: Response) {
  try {
    const { roleId, roleName, permissionIds } = req.body;
    const { expectedPermissionType } = await getUserId(req);

    // validate permissionIds
    if (permissionIds && permissionIds.length > 0) {
      const permissions = await Permission.find({
        _id: { $in: permissionIds },
        type: expectedPermissionType,
        isDeleted: 0,
      });
      if (permissions.length !== permissionIds.length) {
        return throwError(
          "permission.Invalid_permission_ids",
          StatusCodes.NOT_FOUND
        );
      }
    }
    const updatedRole = await Role.findOneAndUpdate(
      { _id: roleId, isDeleted: 0 },
      { roleName, permissionIds },
      { new: true }
    ).select("roleName permissionIds");

    // const differences = await getDifferencesValue(isAvailable, updatedRole);
    // if (Object.keys(differences).length !== 0) {
    //   let description;
    //   if (differences.permissionIds) description = `role "${roleName}" permission updated `
    //   if (differences.roleName) description = `role name changed from "${isAvailable.roleName}" to "${roleName}"`
    //   if (differences.roleName && differences.permissionIds) description = `role permission updated and role name changed from "${isAvailable.roleName}" to "${roleName}"`
    //   // await adminActivity(adminId, "role.role_edit", description);
    // }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.role_updated"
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

// Update role status
async function updateRoleStatus(req: Request, res: Response) {
  try {
    const { id } = req.query;
    const { userId } = await getUserId(req);

    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }

    const role = await Role.findOne({ _id: id, isDeleted: 0, userId });
    if (!role) {
      return throwError("role.Role_not_found", StatusCodes.NOT_FOUND);
    }

    const newStatus = role.status === 1 ? 2 : 1;
    role.status = newStatus;
    await role.save();
    const message =
      newStatus === 1
        ? "role.role_activated_successfully"
        : "role.role_deactivated_successfully";

    // const oldStatus = { status: role.status };
    // const differences = await getDifferencesStatus(oldStatus, role);
    // if (Object.keys(differences).length !== 0) {
    //   const description = describeStatusChanges(differences);
    //   const title = "role.role_status_updated";
    //   await adminActivity(req.user._id, title, description);
    // }
    return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete role
async function deleteRole(req: Request, res: Response) {
  try {
    const { id } = req.query;
    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }

    const { userId } = await getUserId(req);

    const adminsWithRole = await User.findOne({ roleId: id });
    if (adminsWithRole) {
      return throwError(
        "role.role_already_assign",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    const role = await Role.findOne({ _id: id, userId });
    if (!role) return throwError("role.Role_not_found", StatusCodes.NOT_FOUND);
    if (role.isDeleted === 1) {
      return await prepareErrorResponse(
        req,
        res,
        "role.Role_already_deleted",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    role.isDeleted = 1;
    await role.save();

    await adminActivity(
      req.user._id,
      "role.role_delete",
      `role "${role.roleName}" deleted successfully`
    );
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.role_deleted"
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

// Create sub-admin
export const createSubAdmin = async (req: Request, res: Response) => {
  try {
    const { roleId, email, password, name, mobile } = req.body;
    const { userType, _id: currentUserId } = req.user as UserPayload;

    let adminId: string;
    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if ([UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(userType)) {
      adminId = currentUserId.toString();
    }

    // Determine sub-user type to create
    let type = 0;
    if (userType === UserType.SUB_ADMIN) {
      type = UserType.ADMIN; // SUB_ADMIN can now create ADMIN
    } else if (userType === UserType.ADMIN) {
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      type = UserType.SUPERVISOR;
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
      const newRole = await Role.create([{ userId: adminId, status: 1 }]);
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
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Update sub-admin
export const updateSubAdmin = async (req: Request, res: Response) => {
  try {
    const { roleId, email, name, mobile, id } = req.body;
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let adminId: string;
    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if (
      [UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(
        userType
      )
    ) {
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
        return throwError(
          "role.Role_not_found_or_not_owned",
          StatusCodes.FORBIDDEN
        );
      }
    } else {
      const newRole = await Role.create([
        { userId: adminId, status: 1 },
      ]);
      role = newRole[0];
      if (!role) {
        return throwError(
          "role.Role_creation_failed",
          StatusCodes.INTERNAL_SERVER_ERROR
        );
      }
    }

    const updateData: any = {
      name,
      email,
      mobile,
      isActive: 1,
      roleId: role._id,
    };

    user = await User.findOneAndUpdate(
      { _id: id, userType: type, isDeleted: 0 },
      updateData,
      { new: true }
    );

    if (!user) {
      return throwError(
        "role.sub_admin_update_failed",
        StatusCodes.INTERNAL_SERVER_ERROR
      );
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
      .lean();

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
    // Prepare the response with pagination
    return await preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      rolesWithSubAdmins,
      {
        total: totalRoles,
        page: page || 1,
        limit: limit || totalRoles,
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

// Delete sub-admin
export const deleteSubAdmin = async (req: Request, res: Response) => {
  try {
    const { id } = req.query;
    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }

    const { userType, _id: currentUserId } = req.user as UserPayload;
    let adminId: string;

    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if (
      [UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(
        userType
      )
    ) {
      adminId = currentUserId.toString();
    } else {
      return throwError("auth.unauthorized", StatusCodes.UNAUTHORIZED);
    }

    // Determine sub-user type to check
    let type = 0;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      type = UserType.SUPERVISOR;
    }

    // Find the sub-admin user including deleted ones
    const user = await User.findOne({
      _id: id,
      userType: type,
    });

    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if user is already deleted
    if (user.isDeleted === 1) {
      return throwError(
        "role.id_already_deleted",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    // Check if user has any sub-admins under them
    const hasSubAdmins = await User.findOne({
      companyId: user._id,
      isDeleted: 0,
    });

    if (hasSubAdmins) {
      return throwError(
        "role.cannot_delete_has_sub_admins",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    // Perform soft delete
    user.isDeleted = 1;
    await user.save();

    // Log the activity
    await adminActivity(
      req.user._id,
      "role.sub_admin_delete",
      `Sub-admin "${user.name}" (${user.email}) deleted successfully`
    );

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.sub_admin_deleted"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateSubAdminStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.query;
    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let adminId: string;
    if (userType === UserType.ADMIN) {
      adminId = (await getSuperAdminId(req)).toString();
    } else if (
      [UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY].includes(
        userType
      )
    ) {
      adminId = currentUserId.toString();
    }
    // Determine sub-user type to check
    let type = 0;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      type = UserType.SUPERVISOR;
    }
    // Find the sub-admin user
    const user = await User.findOne({
      _id: id,
      userType: type,
      isDeleted: 0,
    });
    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }
    // Toggle the user's active status
    user.isActive = user.isActive === 1 ? 2 : 1;
    await user.save();
    // Log the activity
    // await adminActivity(
    //   req.user._id,
    //   "role.sub_admin_status_update",
    //   `Sub-admin "${user.name}" (${user.email}) status updated to ${user.isActive === 1 ? "active" : "inactive"}`
    // );
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      user.isActive === 1
        ? "role.role_already_activated"
        : "role.role_already_deactivated"
    );
  } catch (error: any) {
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
  updateSubAdmin,
  deleteSubAdmin,
  updateSubAdminStatus,
};
