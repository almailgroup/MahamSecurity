import { Request, Response } from "express";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { RoleTemplate } from "../../models/roleTemplateModel";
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
import { UserPayload } from "../../utils/interface/user";
import { ChatStopReason, RolePermissionType, UserType } from "../../utils/enum";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout, emitRoleUpdated } from "../../utils/helper/socketHelper";
import { propagateRoleTemplateToAllCompanies } from "../../utils/helper/roleHelper";
import {
  handleUserLifecycleStopForChat,
  handleUserReactivatedForChat,
} from "../../utils/helper/chatSiteChangeHelper";
import { io } from "../../server";

export async function getUserId(req: Request) {
  const { userType } = req.user as UserPayload;
  let userId = "";
  let expectedPermissionType = 0;
  if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
    userId = (await getSuperAdminId(req)).toString();
    expectedPermissionType = RolePermissionType.ADMIN;
  }
  if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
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
      return throwError("permission.Invalid_permission_ids", StatusCodes.BAD_REQUEST);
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

// List role
async function listRole(req: Request, res: Response) {
  try {
    const { userId } = await getUserId(req);

    const isAll = parseInt(req.query.isAll as string);

    if (isAll === 1) {
      const roleList = await Role.find({ isDeleted: 0, userId, status: 1 }).select(
        "roleName roleCode"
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
      .select("_id roleName status")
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
      return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.Role_not_found", {
        hasSubAdmin: admin?.hasSubAdmin,
        allPermission: [],
      });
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

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.Role_detail", {
      hasSubAdmin: admin?.hasSubAdmin,
      allPermission: roleWithPermissions,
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

// Get Permissions
async function getPermission(req: Request, res: Response) {
  try {
    const { userType, _id: userId } = req.user as UserPayload;
    const user = await User.findById(userId).select("roleId");
    const roles = await Role.findOne({ _id: user?.roleId }).populate(
      "permissionIds",
      "permissionName"
    );
    const permission =
      roles.permissionIds?.length > 0
        ? roles.permissionIds?.map((permission: any) => permission.permissionName)
        : [];

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.Role_detail", permission);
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
    const { userId, expectedPermissionType } = await getUserId(req);

    // validate permissionIds
    if (permissionIds && permissionIds.length > 0) {
      const permissions = await Permission.find({
        _id: { $in: permissionIds },
        type: expectedPermissionType,
        isDeleted: 0,
      });
      if (permissions.length !== permissionIds.length) {
        return throwError("permission.Invalid_permission_ids", StatusCodes.NOT_FOUND);
      }
    }
    const updatedRole = await Role.findOneAndUpdate(
      { _id: roleId, isDeleted: 0, userId },
      { roleName, permissionIds },
      { new: true }
    ).select("roleName permissionIds");

    // Emit socket logout to all users having this role
    const usersWithRole = await User.find({
      roleId,
      isDeleted: 0,
      isActive: 1,
    }).select("_id");
    await Promise.all(usersWithRole.map((user) => emitRoleUpdated(user._id.toString())));

    // const differences = await getDifferencesValue(isAvailable, updatedRole);
    // if (Object.keys(differences).length !== 0) {
    //   let description;
    //   if (differences.permissionIds) description = `role "${roleName}" permission updated `
    //   if (differences.roleName) description = `role name changed from "${isAvailable.roleName}" to "${roleName}"`
    //   if (differences.roleName && differences.permissionIds) description = `role permission updated and role name changed from "${isAvailable.roleName}" to "${roleName}"`
    //   // await adminActivity(adminId, "role.role_edit", description);
    // }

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
    const statusWithRoles = await User.find({
      roleId: id,
      isDeleted: 0,
      isActive: 1,
    });

    if (statusWithRoles.length > 0) {
      const promises = statusWithRoles.map(async (user) => {
        await emitForceLogout(user._id.toString(), "Your Role has been deactivated");
        await invalidateAllUserTokens(user._id.toString());
      });
      await Promise.all(promises);
    }
    role.status = newStatus;
    await role.save();
    const message =
      newStatus === 1 ? "role.role_activated_successfully" : "role.role_deactivated_successfully";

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

    const adminsWithRole = await User.findOne({ roleId: id, isDeleted: 0 });
    if (adminsWithRole) {
      return throwError("role.role_already_assign", StatusCodes.UNPROCESSABLE_ENTITY);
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

// Create sub-admin
export const createSubAdmin = async (req: Request, res: Response) => {
  try {
    const { roleId, email, password, name, mobile } = req.body;
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let userId: string;
    let type: number;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }
    // Enforce: Only use role created by the same user
    let role;
    if (roleId) {
      role = await Role.findOne({ _id: roleId, userId, isDeleted: 0 });
      if (!role) {
        return throwError("role.Role_not_found_or_not_owned", StatusCodes.FORBIDDEN);
      }
    } else {
      // Create new role under current user's ownership
      const newRole = await Role.create([{ userId, status: 1 }]);
      role = newRole[0];
    }

    // Create user
    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create([
      {
        name: name.trim(),
        email,
        mobile,
        password: hashedPassword,
        userType: type,
        roleId: role?._id,
        companyId: userId,
        isActive: 1,
        hasSubAdmin: false,
      },
    ]);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.sub_admin_created");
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
    let userId: string;
    let type: number;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }

    let user = await User.findOne({
      _id: id,
      userType: type,
      companyId: userId,
      isDeleted: 0,
    });

    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }

    let role;
    if (roleId) {
      role = await Role.findOne({ _id: roleId, userId, isDeleted: 0 });
      if (!role) {
        return throwError("role.Role_not_found_or_not_owned", StatusCodes.FORBIDDEN);
      }
    } else {
      const newRole = await Role.create([{ userId, status: 1 }]);
      role = newRole[0];
      if (!role) {
        return throwError("role.Role_creation_failed", StatusCodes.INTERNAL_SERVER_ERROR);
      }
    }

    const updateData: any = {
      name: name.trim(),
      email,
      mobile,
      // isActive: 1,
      roleId: role._id,
    };

    user = await User.findOneAndUpdate({ _id: id, userType: type, isDeleted: 0 }, updateData, {
      new: true,
    });

    if (!user) {
      return throwError("role.sub_admin_update_failed", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.sub_admin_updated");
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
    let userId: string;
    let type: number;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }

    const pageNumber = parseInt(req.query.page as string) || 1;
    const limitNumber = parseInt(req.query.limit as string) || 10;
    const search = (req.query.search as string)?.trim();
    const isActive = req.query.isActive as string;

    // Base filter always filters companies that are not deleted
    let baseFilter: any = {
      isDeleted: 0,
      companyId: userId,
      userType: type,
    };

    // Add search filter if search is present
    if (search) {
      baseFilter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
      ];
    }
    if (isActive === "1" || isActive === "2") {
      baseFilter.isActive = Number(isActive);
    }

    const totalCompanies = await User.countDocuments(baseFilter);
    const companies = await User.find(baseFilter)
      .select(
        "-google2faSecret -google2faStatus -language -location -password -roleId -userType -lastLogin -walletBalance -createdAt -updatedAt -__v -isDeleted"
      )
      .populate("roleId", "roleName")
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);

    return await preparePaginationResponse(StatusCodes.OK, req, res, companies, {
      total: totalCompanies,
      page: pageNumber,
      limit: limitNumber,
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

// Delete sub-admin
export const deleteSubAdmin = async (req: Request, res: Response) => {
  try {
    const { id } = req.query;
    const { userType, _id: currentUserId } = req.user as UserPayload;

    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }
    let userId: string;
    let type: number;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }

    const user = await User.findOne({
      _id: id,
      userType: type,
      companyId: userId,
    });

    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }
    if (user.isDeleted === 1) {
      return throwError("role.id_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    // Perform soft delete
    user.isDeleted = 1;

    await handleUserLifecycleStopForChat({
      userId: id.toString(),
      stopReason: ChatStopReason.USER_DELETED,
      io,
    });
    // Invalidate tokens and emit logout
    await emitForceLogout(id.toString(), "Your account has been deactivated");
    await invalidateAllUserTokens(id.toString());

    await user.save();

    // Log the activity
    // await adminActivity(
    //   req.user._id,
    //   "role.sub_admin_delete",
    //   `Sub-admin "${user.name}" (${user.email}) deleted successfully`
    // );

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.sub_admin_deleted");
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
    const id = req.query.id as string;
    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.roleId_required", StatusCodes.BAD_REQUEST);
    }
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let userId: string;
    let type: number;
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }
    // Find the sub-admin user
    const user = await User.findOne({
      _id: id,
      userType: type,
      companyId: userId,
      isDeleted: 0,
    });
    if (!user) {
      return throwError("role.sub_admin_not_found", StatusCodes.NOT_FOUND);
    }
    // Toggle the user's active status
    const newStatus = user.isActive === 1 ? 2 : 1;
    user.isActive = newStatus;
    await user.save();
    if (newStatus === 2) {
      await handleUserLifecycleStopForChat({
        userId: id,
        stopReason: ChatStopReason.USER_DEACTIVATED,
        io,
      });
      // Invalidate tokens and emit logout
      await emitForceLogout(id, "Your account has been deactivated");
      await invalidateAllUserTokens(id);
    } else if (newStatus === 1) {
      await handleUserReactivatedForChat({ userId: id, io });
    }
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
      user.isActive === 1 ? "role.role_activated" : "role.role_deactivated"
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

function companyRoleKey(role: {
  roleCode?: string | null;
  roleName?: string | null;
  defaultName?: string | null;
}) {
  return String(role.roleCode || role.roleName || role.defaultName || "")
    .trim()
    .toUpperCase();
}

// Get company roles for policy/news/announcement targeting.
// Company users see their own roles. Admins see role templates plus every
// distinct company role that is not already covered by a template.
export async function getRoleTemplates(req: Request, res: Response) {
  try {
    const { userType } = req.user as UserPayload;
    const isAdminUser = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);

    if (!isAdminUser) {
      const { userId } = await getUserId(req);
      const companyRoles = await Role.find({ isDeleted: 0, userId, status: 1 })
        .select("roleName roleCode")
        .sort({ roleName: 1 });

      if (companyRoles.length > 0) {
        return await prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "role.Roles_retrieved",
          companyRoles
        );
      }
    }

    const filter: Record<string, unknown> = { isDeleted: 0 };
    if (!isAdminUser) {
      filter.status = 1;
    }

    const templates = await RoleTemplate.find(filter)
      .select(isAdminUser ? "_id roleCode defaultName status" : "_id roleCode defaultName")
      .sort({ createdAt: 1 })
      .lean();

    let roles: any[] = templates.map((template) => ({
      ...template,
      roleName: template.defaultName,
    }));

    if (isAdminUser) {
      const companies = await User.find({
        userType: UserType.COMPANY,
        isDeleted: 0,
      })
        .select("_id")
        .lean();

      const companyRoles = companies.length
        ? await Role.find({
            isDeleted: 0,
            status: 1,
            userId: { $in: companies.map((company) => company._id) },
          })
            .select("roleName roleCode")
            .sort({ roleName: 1 })
            .lean()
        : [];

      const seen = new Set(roles.map(companyRoleKey).filter(Boolean));
      for (const role of companyRoles) {
        const key = companyRoleKey(role);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        roles.push({
          _id: role._id,
          roleCode: role.roleCode || role.roleName,
          roleName: role.roleName,
          defaultName: role.roleName,
        });
      }
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.Role_templates_retrieved",
      roles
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

export async function addRoleTemplate(req: Request, res: Response) {
  try {
    const roleCode = String(req.body.roleCode || "").trim().toUpperCase();
    const defaultName = String(req.body.defaultName || "").trim();

    const template = await RoleTemplate.create({
      roleCode,
      defaultName,
      status: 1,
      isDeleted: 0,
    });

    const { created } = await propagateRoleTemplateToAllCompanies({
      roleCode: template.roleCode,
      defaultName: template.defaultName,
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.role_template_created",
      {
        _id: template._id,
        roleCode: template.roleCode,
        defaultName: template.defaultName,
        status: template.status,
        companiesUpdated: created,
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

export async function editRoleTemplate(req: Request, res: Response) {
  try {
    const { id } = req.body;
    const roleCode = req.body.roleCode
      ? String(req.body.roleCode).trim().toUpperCase()
      : undefined;
    const defaultName = req.body.defaultName
      ? String(req.body.defaultName).trim()
      : undefined;

    const template = await RoleTemplate.findOne({ _id: id, isDeleted: 0 });
    if (!template) {
      return throwError("role.role_template_not_found", StatusCodes.NOT_FOUND);
    }

    if (roleCode && roleCode !== template.roleCode) {
      const roleInUse = await Role.findOne({
        roleCode: template.roleCode,
        isDeleted: 0,
      }).select("_id");
      if (roleInUse) {
        return throwError("role.role_template_code_in_use", StatusCodes.UNPROCESSABLE_ENTITY);
      }
      template.roleCode = roleCode;
    }
    if (defaultName) template.defaultName = defaultName;
    await template.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "role.role_template_updated",
      {
        _id: template._id,
        roleCode: template.roleCode,
        defaultName: template.defaultName,
        status: template.status,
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

export async function updateRoleTemplateStatus(req: Request, res: Response) {
  try {
    const { id } = req.query;

    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.role_template_id_required", StatusCodes.BAD_REQUEST);
    }

    const template = await RoleTemplate.findOne({ _id: id, isDeleted: 0 });
    if (!template) {
      return throwError("role.role_template_not_found", StatusCodes.NOT_FOUND);
    }

    template.status = template.status === 1 ? 2 : 1;
    await template.save();

    const message =
      template.status === 1
        ? "role.role_template_activated_successfully"
        : "role.role_template_deactivated_successfully";

    return await prepareSuccessResponse(StatusCodes.OK, req, res, message, {
      _id: template._id,
      roleCode: template.roleCode,
      defaultName: template.defaultName,
      status: template.status,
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

export async function deleteRoleTemplate(req: Request, res: Response) {
  try {
    const { id } = req.query;

    if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
      return throwError("role.role_template_id_required", StatusCodes.BAD_REQUEST);
    }

    const template = await RoleTemplate.findOne({ _id: id, isDeleted: 0 });
    if (!template) {
      return throwError("role.role_template_not_found", StatusCodes.NOT_FOUND);
    }

    const roleInUse = await Role.findOne({
      roleCode: template.roleCode,
      isDeleted: 0,
    }).select("_id");
    if (roleInUse) {
      return throwError("role.role_template_in_use", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    template.isDeleted = 1;
    await template.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "role.role_template_deleted");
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
  getPermission,
  editRole,
  updateRoleStatus,
  deleteRole,
  createSubAdmin,
  getSubAdmin,
  updateSubAdmin,
  deleteSubAdmin,
  updateSubAdminStatus,
  getRoleTemplates,
  addRoleTemplate,
  editRoleTemplate,
  updateRoleTemplateStatus,
  deleteRoleTemplate,
};
