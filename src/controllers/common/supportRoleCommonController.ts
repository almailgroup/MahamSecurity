import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import mongoose from "mongoose";
import {
    getSupportRoleCommonRoleUsers,
    getSupportRoleCommonRoles,
    resolveGuardDefaultSiteFromComplain,
    resolveGuardDefaultSiteFromTicket,
    type SupportRoleCommonModule,
    type SupportRoleCommonListType,
} from "../../utils/helper/supportRoleCommonHelper";

const parseSupportRoleCommonModule = (value: unknown): SupportRoleCommonModule | null => {
    if (value === "complain" || value === "support") {
        return value;
    }
    return null;
};

const parseSupportRoleCommonListType = (value: unknown): SupportRoleCommonListType => {
    if (value === "target") return "target";
    return "assign";
};

export const listSupportRoleCommonRoles = async (req: Request, res: Response) => {
    try {
        const module = parseSupportRoleCommonModule(req.query.module);
        if (!module) {
            return await prepareErrorResponse(
                req,
                res,
                "common.support_role_common_module_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const companyId = await getCompanyId(req);
        const listType = module === "complain" ? parseSupportRoleCommonListType(req.query.listType) : "assign";
        const roles = await getSupportRoleCommonRoles(companyId.toString(), module, listType);
        const messageKey = module === "complain" ? "complain.Roles_found" : "support.Roles_found";

        return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, roles);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getSupportRoleCommonGuardDefaultSite = async (req: Request, res: Response) => {
    try {
        const ticketId = req.query.ticketId as string | undefined;
        const complainId = req.query.complainId as string | undefined;

        const companyId = await getCompanyId(req);

        if (ticketId && complainId) {
            return await prepareErrorResponse(
                req,
                res,
                "common.guard_default_site_single_source",
                StatusCodes.BAD_REQUEST
            );
        }

        if (ticketId) {
            const defaultSite = await resolveGuardDefaultSiteFromTicket(ticketId, companyId.toString());
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "support.Guard_default_site_found",
                defaultSite
            );
        }

        if (complainId) {
            const defaultSite = await resolveGuardDefaultSiteFromComplain(complainId, companyId.toString());
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "complain.Guard_default_site_found",
                defaultSite
            );
        }

        return await prepareErrorResponse(
            req,
            res,
            "common.guard_default_site_source_required",
            StatusCodes.BAD_REQUEST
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

export const listSupportRoleCommonRoleUsers = async (req: Request, res: Response) => {
    try {
        const module = parseSupportRoleCommonModule(req.query.module);
        if (!module) {
            return await prepareErrorResponse(
                req,
                res,
                "common.support_role_common_module_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const roleId = req.query.roleId as string | undefined;
        if (!roleId || !mongoose.Types.ObjectId.isValid(roleId)) {
            const messageKey =
                module === "complain" ? "complain.role_id_required" : "support.role_id_required";
            return await prepareErrorResponse(req, res, messageKey, StatusCodes.BAD_REQUEST);
        }

        const companyId = await getCompanyId(req);
        const users = await getSupportRoleCommonRoleUsers(companyId.toString(), module, roleId);
        const messageKey =
            module === "complain" ? "complain.Role_users_found" : "support.Role_users_found";

        return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, users);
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
    listSupportRoleCommonRoles,
    getSupportRoleCommonGuardDefaultSite,
    listSupportRoleCommonRoleUsers,
};
