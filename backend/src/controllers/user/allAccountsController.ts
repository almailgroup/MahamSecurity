import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import mongoose, { PipelineStage } from "mongoose";
import { User } from "../../models/userModel";
import { Role } from "../../models/roleModel";
import { Company } from "../../models/companyModel";
import { UserType } from "../../utils/enum";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { adminRemovalPlan, needsCompany } from "../../services/accountRemovalPlan";
import {
    removeGuardAccount,
    removeRoleAccount,
    removeSiteAccount,
    removeSiteSupervisorAccount,
} from "../../services/accountRemovalService";

/*
 * GET /user/all-accounts (platform admin only)
 *
 * One list of every account on the platform, across all companies, with its account type, role
 * and company. Deleted accounts are left out. Never returns passwords, 2FA secrets or tokens.
 *
 * Query (all optional):
 *   page (default 1), limit (default 20, at most 100)
 *   search    name, email or mobile contains this text (case-insensitive, at most 100 characters)
 *   userType  one type or a comma list: 1 admin, 2 sub admin, 3 company owner, 4 company staff,
 *             5 employee (guard), 6 site management, 8 site supervisor
 *   status    1 = active only, 2 = inactive only
 *   companyId the company owner's user id: that company's owner and everyone in it
 *
 * Reply rows: { _id, name, email, mobile, profileImage, userType, isActive, lastLogin, createdAt,
 *               role: { _id, roleName } | null, company: { _id, name } | null }
 * company is null for the admin and sub admins; for a company owner it is their own company.
 */

const LISTED_TYPES = [
    UserType.ADMIN,
    UserType.SUB_ADMIN,
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.GUARD,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
];
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const positiveInt = (value: unknown, fallback: number) => {
    const n = Number.parseInt(String(value ?? ""), 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function buildAllAccountsMatch(query: Record<string, unknown>) {
    const conditions: Record<string, unknown>[] = [{ isDeleted: 0 }];

    const requestedTypes = String(query.userType ?? "")
        .split(",")
        .map((t) => Number(t.trim()))
        .filter((t) => LISTED_TYPES.includes(t));
    conditions.push({ userType: { $in: requestedTypes.length ? requestedTypes : LISTED_TYPES } });

    const status = String(query.status ?? "");
    if (status === "1") conditions.push({ isActive: 1 });
    else if (status === "2") conditions.push({ isActive: { $ne: 1 } });

    const companyId = String(query.companyId ?? "");
    if (companyId && mongoose.Types.ObjectId.isValid(companyId)) {
        const id = new mongoose.Types.ObjectId(companyId);
        conditions.push({ $or: [{ _id: id, userType: UserType.COMPANY }, { companyId: id }] });
    }

    const search = String(query.search ?? "").trim().slice(0, MAX_SEARCH_LENGTH);
    if (search) {
        const pattern = { $regex: escapeRegex(search), $options: "i" };
        conditions.push({ $or: [{ name: pattern }, { email: pattern }, { mobile: pattern }] });
    }

    return { $and: conditions };
}

async function listAllAccounts(req: Request, res: Response) {
    try {
        const page = positiveInt(req.query.page, 1);
        const limit = Math.min(positiveInt(req.query.limit, DEFAULT_LIMIT), MAX_LIMIT);

        const pipeline: PipelineStage[] = [
            { $match: buildAllAccountsMatch(req.query as Record<string, unknown>) },
            { $sort: { userType: 1, name: 1, _id: 1 } },
            {
                $facet: {
                    data: [
                        { $skip: (page - 1) * limit },
                        { $limit: limit },
                        {
                            $lookup: {
                                from: Role.collection.name,
                                localField: "roleId",
                                foreignField: "_id",
                                as: "role",
                                pipeline: [{ $project: { _id: 1, roleName: 1 } }],
                            },
                        },
                        {
                            $addFields: {
                                companyUserId: {
                                    $cond: [{ $eq: ["$userType", UserType.COMPANY] }, "$_id", "$companyId"],
                                },
                            },
                        },
                        {
                            $lookup: {
                                from: Company.collection.name,
                                localField: "companyUserId",
                                foreignField: "company",
                                as: "companyProfile",
                                pipeline: [{ $project: { _id: 0, companyName: 1 } }],
                            },
                        },
                        {
                            $lookup: {
                                from: User.collection.name,
                                localField: "companyUserId",
                                foreignField: "_id",
                                as: "companyOwner",
                                pipeline: [{ $project: { _id: 0, name: 1 } }],
                            },
                        },
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                email: 1,
                                mobile: 1,
                                profileImage: 1,
                                userType: 1,
                                isActive: 1,
                                lastLogin: 1,
                                createdAt: 1,
                                role: { $ifNull: [{ $first: "$role" }, null] },
                                company: {
                                    $cond: [
                                        { $ifNull: ["$companyUserId", false] },
                                        {
                                            _id: "$companyUserId",
                                            name: {
                                                $ifNull: [
                                                    { $first: "$companyProfile.companyName" },
                                                    { $first: "$companyOwner.name" },
                                                ],
                                            },
                                        },
                                        null,
                                    ],
                                },
                            },
                        },
                    ],
                    total: [{ $count: "count" }],
                },
            },
        ];

        const [result] = await User.aggregate(pipeline);
        const rows = result?.data ?? [];
        const total = result?.total?.[0]?.count ?? 0;

        return preparePaginationResponse(StatusCodes.OK, req, res, rows, { total, page, limit });
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

/*
 * DELETE /user/all-accounts/delete?userId=… (platform admin only)
 *
 * Deletes one account from All accounts: a sub admin, a company staff member, an employee, a
 * site (its site management account) or a site supervisor. It runs the same steps and checks as
 * the company's own Delete (accountRemovalService): an employee with active schedules or pending
 * requests, or a site with active schedules or employees, is refused with the same message. The
 * delete is soft, so the account's history stays. Company owners are deleted with their company
 * (DELETE /company/delete-company); the platform admin account is never deleted.
 */
async function deleteAccountAsAdmin(req: Request, res: Response) {
    try {
        const userId = String(req.query.userId ?? "");
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return throwError("company.Invalid_user_id", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        if (String(req.user?._id) === userId) {
            return throwError("user.cannot_delete_platform_admin", StatusCodes.FORBIDDEN);
        }

        const user = await User.findOne({ _id: userId, isDeleted: 0 });
        if (!user) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

        const plan = adminRemovalPlan(user.userType);
        if (plan.kind === "refuse") return throwError(plan.message, StatusCodes.FORBIDDEN);

        const companyId = user.companyId ? String(user.companyId) : null;
        if (needsCompany(plan) && !companyId) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

        const performedBy = req.user?._id;
        if (plan.kind === "guard") await removeGuardAccount({ guard: user, companyId: companyId!, performedBy });
        else if (plan.kind === "site") await removeSiteAccount({ site: user, companyId: companyId!, performedBy });
        else if (plan.kind === "site-supervisor") await removeSiteSupervisorAccount({ user });
        else await removeRoleAccount({ user });

        return prepareSuccessResponse(StatusCodes.OK, req, res, "user.admin_account_deleted");
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export default { listAllAccounts, deleteAccountAsAdmin };
