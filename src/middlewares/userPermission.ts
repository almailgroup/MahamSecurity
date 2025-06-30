import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../utils/interface/user";
import { throwError } from "../utils/handler/errorHandler";
import { User } from "../models/userModel";
import { Role } from "../models/roleModel";

export const checkUserPermissionMiddleware = (routePermissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { _id, userType }: UserPayload = req.user;
      if ([UserType.SUPERVISOR, UserType.SUB_ADMIN].includes(userType)) {
        const findUser = await User.findOne({ _id }).select("roleId");
        const roles = await Role.findOne({ _id: findUser?.roleId }).populate("permissionIds", "permissionName")
        const permissions =
          roles.permissionIds?.length > 0
            ? roles.permissionIds?.map(
              (permission: any) => permission.permissionName
            )
            : [];
        console.log(permissions);
        if (routePermissions.some((permission: string) => permissions.includes(permission))) {
          next();
        } else {
          return throwError(
            `You do not have the required permissions to access this module.`,
            StatusCodes.NOT_ACCEPTABLE
          )
        }
      } else {
        next();
      }
    } catch (error: any) {
      return await prepareErrorResponse(
        req,
        res,
        error.message || "error.internal_server_error",
        error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
      );
    }
  };
}; 