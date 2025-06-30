import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../utils/interface/user";
import { throwError } from "../utils/handler/errorHandler";
import { User } from "../models/userModel";
import { Role } from "../models/roleModel";

export const checkUserPermissionMiddleware = (requiredPermissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { _id, userType }: UserPayload = req.user;
      const skipCheck = req.query.isPermission === "true";

      if (![UserType.SUPERVISOR, UserType.SUB_ADMIN].includes(userType)) {
        return next(); // No permission check needed
      }

      if (skipCheck) {
        return next(); // Bypassing permission check
      }

      const user = await User.findById(_id).select("roleId");
      if (!user?.roleId) {
        return throwError("Role not found for the user", StatusCodes.UNAUTHORIZED);
      }

      const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
      const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

      const hasAccess = requiredPermissions.some((perm) => userPermissions.includes(perm));
      console.log(requiredPermissions,userPermissions);
      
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
