import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { UserPayload } from "../utils/interface/user";
import { throwError } from "../utils/handler/errorHandler";
import { User } from "../models/userModel";
import { Role } from "../models/roleModel";
import { SupportTicket } from "../models/supportTicketModel";
import mongoose from "mongoose";

const MANAGED_SUPPORT_TICKET_USER_TYPES = [UserType.GUARD, UserType.SITE_SUPERVISOR];

const parseFilterUserTypes = (filterUserType?: string): number[] => {
  if (!filterUserType?.trim()) return [];
  return filterUserType
    .split(",")
    .map((type) => Number(type.trim()))
    .filter((type) => !Number.isNaN(type));
};

const getRequestTicketId = (req: Request): string | null => {
  const fromQuery = (req.query.ticketId || req.query.id) as string | undefined;
  const fromBody = req.body?.ticketId as string | undefined;
  const ticketId = fromQuery || fromBody;
  if (!ticketId || !mongoose.Types.ObjectId.isValid(ticketId)) return null;
  return ticketId;
};

const isManagedSupportTicketRequest = async (req: Request): Promise<boolean> => {
  const filterTypes = parseFilterUserTypes(req.query.userType as string | undefined);
  if (filterTypes.some((type) => MANAGED_SUPPORT_TICKET_USER_TYPES.includes(type))) {
    return true;
  }

  const ticketId = getRequestTicketId(req);
  if (!ticketId) return false;

  const ticket = await SupportTicket.findById(ticketId).select("userType").lean();
  return !!ticket && MANAGED_SUPPORT_TICKET_USER_TYPES.includes(ticket.userType);
};

/**
 * Supervisors may always use Admin support tickets (company/supervisor tickets).
 * Employee (guard) and Site ticket modules require the given supervisor permissions.
 */
export const checkSupervisorManagedSupportTicketPermission = (
  requiredPermissions: string[],
  useOrLogic: boolean = false
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { _id, userType }: UserPayload = req.user;

      if (userType !== UserType.COMPANY_ROLE) {
        return next();
      }

      const isManaged = await isManagedSupportTicketRequest(req);
      if (!isManaged) {
        return next();
      }

      const user = await User.findById(_id).select("roleId");
      if (!user?.roleId) {
        return throwError("role.role_not_found", StatusCodes.UNAUTHORIZED);
      }

      const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
      const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

      const hasAccess = useOrLogic
        ? requiredPermissions.some((perm) => userPermissions.includes(perm))
        : requiredPermissions.every((perm) => userPermissions.includes(perm));

      if (!hasAccess) {
        return throwError("permission.module_access_denied", StatusCodes.NOT_ACCEPTABLE);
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

export const checkUserPermissionMiddleware = (
  requiredPermissions: {
    [key in UserType]?: string[];
  },
  useOrLogic: boolean = false
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { _id, userType }: UserPayload = req.user;
      // The old web portal sends isPermission=true to fill drop-down lists (sites, employees,
      // roles) for staff who may not have the list permission itself. Honour it for reads only:
      // it must never let anyone add, change or delete without the permission.
      const skipCheck = req.method === "GET" && req.query.isPermission === "true";

      if (![UserType.COMPANY_ROLE, UserType.SUB_ADMIN].includes(userType) || skipCheck) {
        return next(); // No permission check needed
      }

      const user = await User.findById(_id).select("roleId");
      if (!user?.roleId) {
        return throwError("role.role_not_found", StatusCodes.UNAUTHORIZED);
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
        return throwError("permission.module_access_denied", StatusCodes.NOT_ACCEPTABLE);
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
  if (![UserType.COMPANY_ROLE, UserType.SUB_ADMIN].includes(userType) || skipCheck) {
    return; // No permission check needed
  }

  const user = await User.findById(userId).select("roleId");
  if (!user?.roleId) {
    throwError("role.role_not_found", StatusCodes.UNAUTHORIZED);
  }

  const role = await Role.findById(user.roleId).populate("permissionIds", "permissionName");
  const userPermissions = role?.permissionIds?.map((p: any) => p.permissionName) || [];

  const permissionsForRole = requiredPermissions[userType] || [];
  const hasAccess = permissionsForRole.every((perm) => userPermissions.includes(perm));
  if (!hasAccess) {
    throwError("permission.module_access_denied", StatusCodes.NOT_ACCEPTABLE);
  }
};

export const isPermission = async (
  userId: string,
  userType: UserType,
  requiredPermissions: { [key in UserType]?: string[] }
) => {
  if (![UserType.COMPANY_ROLE, UserType.SUB_ADMIN].includes(userType)) {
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
