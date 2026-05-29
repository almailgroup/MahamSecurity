import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../utils/interface/user";
import { throwError } from "../utils/handler/errorHandler";
import { User } from "../models/userModel";
import { Role } from "../models/roleModel";

export const checkUserPermissionMiddleware = (
  requiredPermissions: {
    [key in UserType]?: string[];
  },
  useOrLogic: boolean = false
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { _id, userType }: UserPayload = req.user;
      const skipCheck = req.query.isPermission === "true";

      if (![UserType.SUPERVISOR, UserType.SUB_ADMIN].includes(userType) || skipCheck) {
        return next(); // No permission check needed
      }

      const user = await User.findById(_id).select("roleId");
      if (!user?.roleId) {
        return throwError("Role not found for the user", StatusCodes.UNAUTHORIZED);
      }

      const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
      const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

      const permissionsForRole = requiredPermissions[userType as UserType] || [];

      // If useOrLogic is true, check if user has AT LEAST ONE of the required permissions
      // Otherwise, check if user has ALL required permissions
      const hasAccess = useOrLogic
        ? permissionsForRole.some((perm: string) => userPermissions.includes(perm))
        : permissionsForRole.every((perm: string) => userPermissions.includes(perm));

      if (!hasAccess) {
        return throwError(
          "You do not have the required permissions to access this module.",
          StatusCodes.NOT_ACCEPTABLE
        );
      }

      return next();
    } catch (error: any) {
      return prepareErrorResponse(
        req,
        res,
        error.message || "error.internal_server_error",
        error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
      );
    }
  };
};

export const checkUserPermission = async (
  userId: string,
  userType: UserType,
  requiredPermissions: { [key in UserType]?: string[] },
  skipCheck = false
) => {
  if (![UserType.SUPERVISOR, UserType.SUB_ADMIN].includes(userType) || skipCheck) {
    return; // No permission check needed
  }

  const user = await User.findById(userId).select("roleId");
  if (!user?.roleId) {
    throwError("Role not found for the user", StatusCodes.UNAUTHORIZED);
  }

  const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
  const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

  const permissionsForRole = requiredPermissions[userType] || [];
  const hasAccess = permissionsForRole.every((perm) => userPermissions.includes(perm));
  if (!hasAccess) {
    throwError(
      "You do not have the required permissions to access this module.",
      StatusCodes.NOT_ACCEPTABLE
    );
  }
};

export const isPermission = async (
  userId: string,
  userType: UserType,
  requiredPermissions: { [key in UserType]?: string[] }
) => {
  if (![UserType.SUPERVISOR, UserType.SUB_ADMIN].includes(userType)) {
    return true; // No permission check needed
  }

  const user = await User.findById(userId).select("roleId");
  if (!user?.roleId) return false;

  const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
  const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

  const permissionsForRole = requiredPermissions[userType] || [];
  const hasAccess = permissionsForRole.every((perm) => userPermissions.includes(perm));
  if (!hasAccess) return false;
  return true;
};
