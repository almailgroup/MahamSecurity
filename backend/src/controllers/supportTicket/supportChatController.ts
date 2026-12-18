import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { SupportTicket } from "../../models/supportTicketModel";
import { SupportChat } from "../../models/supportChatModel";
import { User } from "../../models/userModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import {
    ExportFormat,
    MessageType,
    NotificationType,
    SupportTicketAssignType,
    SupportTicketHistoryAction,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
} from "../../utils/enum";
import { getCompanyAttendanceTimezone, getCompanyId, getSuperAdminId } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import mongoose, { PipelineStage } from "mongoose";
import { throwError } from "../../utils/handler/errorHandler";
import { Scheduling } from "../../models/schedulingModel";
import moment from "moment-timezone";
import ExcelJS from "exceljs";
import ejs from "ejs";
import path from "path";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";
import { exportFileTimestamp } from "../../utils/helper/exportLanguageHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import { io } from "../../server";
import { sendNotification } from "../notification/notificationController";
import { isPermission } from "../../middlewares/userPermission";
import { t } from "../../i18n/i18n";
import { Role } from "../../models/roleModel";
import {
    addSupportTicketHistoryLog,
    applyAdminTicketAssignment,
    applyTicketAssignment,
    buildSubAdminTicketAccessFilter,
    buildSupervisorTicketAccessFilter,
    buildSupportTicketAssignmentLookupStages,
    buildSupportTicketListProjection,
    canAdminAssignCompanyTicket,
    canAdminInteractWithCompanyTicket,
    canApproveTicket,
    canUserApproveTicket,
    getActiveSiteForGuard,
    getAdminAssignmentRecipients,
    getAssignmentRecipients,
    isAdminTicketAssignedToSupport,
    isCompanyAdminTicket,
    isGuardOrSiteTicket,
    POST_APPROVAL_REVIEW_STATUSES,
    subAdminHasAccessToTicket,
    validateCompanyRole,
    validateCompanyRoleSupportPermission,
    checkIfRoleIsCeo,
} from "../../utils/helper/supportTicketHelper";

async function createTicket(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const { subject, message, mediaMessage, msgType, assignToRoleId } = req.body;
        const { userType, _id: userId } = req.user as UserPayload;
        let ticketNo = new Date().getTime();

        const ticketPayload: Record<string, unknown> = {
            userId,
            userType,
            subject,
            message,
            mediaMessage,
            ticketNo,
            msgType,
        };

        // Guard + Site Supervisor: select company role at create.
        // Site Management + Company: do not select company role.
        const requiresCompanyRoleOnCreate =
            userType === UserType.GUARD || userType === UserType.SITE_SUPERVISOR;

        if (requiresCompanyRoleOnCreate) {
            if (!assignToRoleId || !mongoose.Types.ObjectId.isValid(assignToRoleId)) {
                return throwError("support.assigned_role_required", StatusCodes.BAD_REQUEST);
            }

            const role = await validateCompanyRole(assignToRoleId, companyId.toString());
            if (!role) {
                return throwError("support.invalid_assigned_role", StatusCodes.BAD_REQUEST);
            }

            ticketPayload.assignToRoleId = assignToRoleId;
        }

        if (userType === UserType.GUARD) {
            const defaultSite = await getActiveSiteForGuard(userId.toString());
            if (defaultSite?._id) {
                ticketPayload.defaultSiteManagementId = defaultSite._id;
            }
        }

        const ticketData = await SupportTicket.create(ticketPayload);
        const chatData = await SupportChat.create({
            ticketId: ticketData?._id,
            senderId: userId,
            message,
            mediaMessage,
            msgType,
        });

        if (isGuardOrSiteTicket(userType) || isCompanyAdminTicket(userType)) {
            await addSupportTicketHistoryLog({
                ticketId: ticketData._id,
                actionBy: { user: userId, userType },
                fromStatus: null,
                toStatus: SupportTicketReviewStatus.PENDING_REVIEW,
                action: SupportTicketHistoryAction.TICKET_CREATED,
            });
        }

        // On ticket creation: notify only the company (for Guard/Site tickets).
        // Assigned person receives notification after company approves the ticket.
        if (isGuardOrSiteTicket(userType)) {
            const companyUser = await User.findOne({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id");
            if (companyUser) {
                await sendNotification({
                    senderId: userId,
                    recipientId: companyUser._id.toString(),
                    notificationType: NotificationType.SUPPORT_TICKET_CREATED,
                    ticketId: ticketData._id.toString(),
                });
            }
        } else if (isCompanyAdminTicket(userType)) {
            // Company/Supervisor tickets are assigned to Admin by default — notify Admin only
            const admins = await User.find({ userType: UserType.ADMIN, isDeleted: 0 }, "_id");
            await Promise.all(
                admins.map((admin) =>
                    sendNotification({
                        senderId: userId,
                        recipientId: admin._id.toString(),
                        notificationType: NotificationType.SUPPORT_TICKET_CREATED,
                        ticketId: ticketData._id.toString(),
                    })
                )
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "support.Ticket_created_successfully"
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

async function buildTicketSearchQuery(req: Request, userType: UserType, userId: string) {
    let searchQuery: any = {};

    if (userType === UserType.ADMIN) {
        searchQuery.userType = { $in: [UserType.COMPANY, UserType.COMPANY_ROLE] };
    } else if (userType === UserType.SUB_ADMIN) {
        const currentUser = await User.findById(userId).select("roleId");
        searchQuery = buildSubAdminTicketAccessFilter(currentUser?.roleId, userId);
    } else if ([UserType.COMPANY].includes(userType)) {
        const companyId: any = await getCompanyId(req);
        const companyUsers = await User.find({
            companyId: companyId,
            isDeleted: 0,
        }).select("_id");
        const companyUserIds = companyUsers?.length != 0 ? companyUsers.map((u) => u._id) : [];

        searchQuery.userId = { $in: [...companyUserIds, new mongoose.Types.ObjectId(companyId)] };
        searchQuery.userType = {
            $in: [
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD,
            ],
        };
    } else if ([UserType.SITE_MANAGEMENT].includes(userType)) {
        const listScope = String(req.query.listScope || "").toLowerCase();
        const creatorTypeFilter = req.query.userType
            ? Number(String(req.query.userType).split(",")[0])
            : NaN;
        const baseConditions = {
            userId: new mongoose.Types.ObjectId(userId),
            userType: UserType.SITE_MANAGEMENT,
        };
        const assignedConditions: Record<string, unknown> = {
            assignToSiteManagementId: new mongoose.Types.ObjectId(userId),
            assignType: SupportTicketAssignType.SITE_MANAGER,
            reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
        };
        if (
            !Number.isNaN(creatorTypeFilter) &&
            [UserType.GUARD, UserType.SITE_SUPERVISOR].includes(creatorTypeFilter)
        ) {
            assignedConditions.userType = creatorTypeFilter;
        }
        if (listScope === "own") {
            searchQuery = baseConditions;
        } else if (listScope === "assigned") {
            searchQuery = assignedConditions;
        } else {
            searchQuery = { $or: [baseConditions, assignedConditions] };
        }
    } else if ([UserType.SITE_SUPERVISOR].includes(userType)) {
        const listScope = String(req.query.listScope || "").toLowerCase();
        const creatorTypeFilter = req.query.userType
            ? Number(String(req.query.userType).split(",")[0])
            : NaN;
        const baseConditions = {
            userId: new mongoose.Types.ObjectId(userId),
            userType: UserType.SITE_SUPERVISOR,
        };

        const assignedConditions: Record<string, unknown> = {
            assignToSiteSupervisorId: new mongoose.Types.ObjectId(userId),
            assignType: SupportTicketAssignType.SITE,
            reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
        };
        if (
            !Number.isNaN(creatorTypeFilter) &&
            [UserType.GUARD, UserType.SITE_MANAGEMENT].includes(creatorTypeFilter)
        ) {
            assignedConditions.userType = creatorTypeFilter;
        }
        if (listScope === "own") {
            searchQuery = baseConditions;
        } else if (listScope === "assigned") {
            searchQuery = assignedConditions;
        } else {
            searchQuery = { $or: [baseConditions, assignedConditions] };
        }
    } else if ([UserType.GUARD].includes(userType)) {
        searchQuery = {
            userId: new mongoose.Types.ObjectId(userId),
            userType: UserType.GUARD,
        };
    } else if ([UserType.COMPANY_ROLE].includes(userType)) {
        const currentUser = await User.findById(userId).select("roleId companyId");

        if (!currentUser?.roleId) {
            searchQuery._id = new mongoose.Types.ObjectId("000000000000000000000000");
        } else {
            const isCeo = await checkIfRoleIsCeo(currentUser.roleId);
            const accessFilter = buildSupervisorTicketAccessFilter(currentUser.roleId, userId, isCeo);
            searchQuery = {
                $or: [
                    { userId: new mongoose.Types.ObjectId(userId) },
                    accessFilter,
                ],
            };
        }
    }

    return searchQuery;
}

export async function getRunningSchedules(userId: string | mongoose.Types.ObjectId, field: string) {
    const activeSchedules = await Scheduling.find({
        siteManagementId: userId,
        isDeleted: 0,
        isCancel: 1,
    }).lean();

    return activeSchedules
        .filter((s) => s.assigneeId && s.fromDate && s.toDate)
        .map((s) => {
            const dateCondition = {
                createdAt: {
                    $gte: moment(s.fromDate).startOf("day").utc().toDate(),
                    $lte: moment(s.toDate).endOf("day").utc().toDate(),
                },
            };

            return field === "senderId" ? dateCondition : { [field]: s.assigneeId, ...dateCondition };
        });
}

async function listOfTicket(req: Request, res: Response) {
    try {
        const { userType, _id: userId } = req.user as UserPayload;
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const filterUserType = req.query.userType as string;
        const status = req.query.status as string;
        const search = req.query.search as string;
        const skip = (page - 1) * limit;
        let searchQuery = await buildTicketSearchQuery(req, userType, userId.toString());
        if (search) {
            const searchConditions = [
                { subject: { $regex: search, $options: "i" } },
                { message: { $regex: search, $options: "i" } },
                { "userData.name": { $regex: search, $options: "i" } },
                { ticketNo: { $regex: search, $options: "i" } },
            ];
            if (searchQuery.$or) {
                const { $or, ...restOfQuery } = searchQuery;
                searchQuery = {
                    ...restOfQuery,
                    $and: [
                        { $or },
                        { $or: searchConditions }
                    ]
                };
            } else {
                searchQuery.$or = searchConditions;
            }
        }
        const listScope = String(req.query.listScope || "").toLowerCase();
        const siteScopedList =
            [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType) &&
            (listScope === "own" || listScope === "assigned");
        if (filterUserType && !siteScopedList) {
            const userTypeArray = filterUserType?.split(",");
            searchQuery.userType = { $in: userTypeArray?.map((type) => +type) };
        } else if (userType === UserType.COMPANY_ROLE) {
            // Without Employee/Site permission, supervisors only see Admin tickets (own company/supervisor tickets)
            const hasManagedAccess = await isPermission(userId.toString(), UserType.COMPANY_ROLE, {
                [UserType.COMPANY_ROLE]: ["supervisor_support_ticket_list"],
            });
            if (!hasManagedAccess) {
                searchQuery.userType = {
                    $in: [UserType.COMPANY, UserType.COMPANY_ROLE],
                };
            }
        }
        if (status) {
            searchQuery.status = { $in: [+status] };
        }

        const reviewStatusFilter = req.query.reviewStatus as string;
        if (reviewStatusFilter !== undefined && reviewStatusFilter !== "") {
            searchQuery.reviewStatus = +reviewStatusFilter;
        }

        const fromDate = (req.query.fromDate as string)?.trim();
        const toDate = (req.query.toDate as string)?.trim();
        if (fromDate || toDate) {
            let zone = "UTC";
            if (userType !== UserType.ADMIN && userType !== UserType.SUB_ADMIN) {
                const companyId = await getCompanyId(req);
                if (companyId) {
                    const companyTz = await getCompanyAttendanceTimezone(String(companyId));
                    zone = resolveAttendanceZone(companyTz);
                }
            }
            const createdAtFilter: Record<string, Date> = {};
            if (fromDate) {
                createdAtFilter.$gte = moment.tz(fromDate, "YYYY-MM-DD", zone).startOf("day").toDate();
            }
            if (toDate) {
                createdAtFilter.$lte = moment.tz(toDate, "YYYY-MM-DD", zone).endOf("day").toDate();
            }
            searchQuery.createdAt = createdAtFilter;
        }

        if (Object.keys(searchQuery).length === 0) {
            return preparePaginationResponse(
                StatusCodes.OK,
                req,
                res,
                { tickets: [] },
                { total: 0, page, limit }
            );
        }
        const pipeline: PipelineStage[] = [
            {
                $addFields: {
                    statusOrder: {
                        $switch: {
                            branches: [
                                { case: { $eq: ["$status", SupportTicketStatus.OPEN] }, then: 0 }, // OPEN
                                { case: { $eq: ["$status", SupportTicketStatus.RESPONSE] }, then: 1 }, // RESPONSE
                                { case: { $eq: ["$status", SupportTicketStatus.CLOSE] }, then: 2 }, // CLOSE
                            ],
                            default: 3,
                        },
                    },
                },
            },
            {
                $sort: { statusOrder: 1, createdAt: -1 },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "userData",
                    pipeline: [
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                profileImage: 1,
                                userType: 1,
                                isActive: 1,
                                isDeleted: 1,
                            },
                        },
                    ],
                },
            },
            {
                $unwind: {
                    path: "$userData",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $match: {
                    ...searchQuery,
                    "userData.isDeleted": { $ne: 1 },
                },
            },
            ...buildSupportTicketAssignmentLookupStages(),
            {
                $project: {
                    _id: 0,
                    userId: 1,
                    ticketId: "$_id",
                    subject: 1,
                    message: 1,
                    mediaMessage: 1,
                    status: 1,
                    msgType: 1,
                    userType: 1,
                    createdAt: 1,
                    ticketNo: 1,
                    userData: "$userData",
                    ...buildSupportTicketListProjection(),
                },
            },
            {
                $facet: {
                    data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
                    total: [{ $count: "count" }],
                },
            },
        ];
        const result = await SupportTicket.aggregate(pipeline);

        const tickets = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;

        let isCeo = false;
        if (userType === UserType.COMPANY_ROLE && req.user?.roleId) {
            isCeo = await checkIfRoleIsCeo(req.user.roleId);
        }

        let hasCeoUser = false;
        if (userType === UserType.COMPANY) {
            const companyId = await getCompanyId(req);
            const ceoRole = await Role.findOne({
                userId: new mongoose.Types.ObjectId(companyId.toString()),
                isDeleted: 0,
                status: 1,
                $or: [
                    { roleCode: "CEO" },
                    { roleCode: null, roleName: "CEO" }
                ]
            }).select("_id");
            if (ceoRole) {
                const ceoUser = await User.findOne({
                    companyId: new mongoose.Types.ObjectId(companyId.toString()),
                    roleId: ceoRole._id,
                    userType: UserType.COMPANY_ROLE,
                    isDeleted: 0,
                    isActive: 1
                }).select("_id");
                if (ceoUser) {
                    hasCeoUser = true;
                }
            }
        }

        const enrichedTickets = tickets.map((ticket: any) => ({
            ...ticket,
            canApprove:
                userType === UserType.ADMIN
                    ? canAdminAssignCompanyTicket(ticket)
                    : canUserApproveTicket(userType, ticket, isCeo, hasCeoUser),
        }));

        return preparePaginationResponse(StatusCodes.OK, req, res, enrichedTickets, {
            total,
            page: page || 1,
            limit: limit || total,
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

async function getTicketData(req: Request, res: Response) {
    try {
        const { userType, _id: userId } = req.user as UserPayload;
        const { id } = req.query;

        if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
            throwError("support.Invalid_ticket_id", StatusCodes.BAD_REQUEST);
        }

        const searchQuery = await buildTicketSearchQuery(req, userType, userId.toString());
        searchQuery._id = new mongoose.Types.ObjectId(id as string);

        const [ticketDetails] = await SupportTicket.aggregate([
            { $match: searchQuery },
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "userData",
                    pipeline: [
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                profileImage: 1,
                                userType: 1,
                                isActive: 1,
                                isDeleted: 1,
                            },
                        },
                    ],
                },
            },
            {
                $unwind: {
                    path: "$userData",
                    preserveNullAndEmptyArrays: true,
                },
            },
            ...buildSupportTicketAssignmentLookupStages(),
            {
                $project: {
                    _id: 0,
                    userId: 1,
                    ticketId: "$_id",
                    subject: 1,
                    message: 1,
                    mediaMessage: 1,
                    status: 1,
                    msgType: 1,
                    userType: 1,
                    createdAt: 1,
                    ticketNo: 1,
                    userData: "$userData",
                    ...buildSupportTicketListProjection(),
                },
            },
        ]);

        if (!ticketDetails) {
            return throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
        }

        let isCeo = false;
        if (userType === UserType.COMPANY_ROLE && req.user?.roleId) {
            isCeo = await checkIfRoleIsCeo(req.user.roleId);
        }

        let ceoUserExists = false;
        if (userType === UserType.COMPANY) {
            const companyId = await getCompanyId(req);
            const ceoRole = await Role.findOne({
                userId: new mongoose.Types.ObjectId(companyId.toString()),
                isDeleted: 0,
                status: 1,
                $or: [
                    { roleCode: "CEO" },
                    { roleCode: null, roleName: "CEO" }
                ]
            }).select("_id");
            
            if (ceoRole) {
                const ceoUser = await User.findOne({
                    companyId: new mongoose.Types.ObjectId(companyId.toString()),
                    roleId: ceoRole._id,
                    userType: UserType.COMPANY_ROLE,
                    isDeleted: 0,
                    isActive: 1
                }).select("_id");
                if (ceoUser) {
                    ceoUserExists = true;
                }
            }
        }


        const ticketResponse = {
            ...ticketDetails,
            canApprove:
                userType === UserType.ADMIN
                    ? canAdminAssignCompanyTicket(ticketDetails)
                    : canUserApproveTicket(userType, ticketDetails, isCeo, ceoUserExists),
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "support.Ticket_details_found",
            ticketResponse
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

async function validateAndGetTicket(
    req: Request,
    userType: UserType,
    userId: string,
    ticketId: string
) {
    if (!ticketId || !mongoose.Types.ObjectId.isValid(ticketId)) {
        throwError("support.Invalid_ticket_id", StatusCodes.BAD_REQUEST);
    }

    const searchQuery = await buildTicketSearchQuery(req, userType, userId.toString());
    // $and, not searchQuery._id = ...: some access rules are themselves an _id rule (a staff
    // account without a role gets a "match nothing" _id), and overwriting it would open every ticket.
    const findTicket = await SupportTicket.findOne({
        $and: [searchQuery, { _id: new mongoose.Types.ObjectId(ticketId) }],
    });
    if (!findTicket) {
        throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
    }

    return findTicket;
}

const MANAGED_TICKET_CREATOR_TYPES = [UserType.GUARD, UserType.SITE_SUPERVISOR];

/**
 * Live updates: may this person join a ticket's room (socket event joinSupportChat)?
 * Same rules as reading the ticket's chat (GET /support-ticket/chat-list): the person must be
 * able to see the ticket, sub admins need admin_support_ticket_list + admin_support_ticket_view_chat,
 * and company staff need the supervisor ticket permissions for employee and site supervisor tickets.
 */
export async function canJoinSupportTicketRoom(
    user: { _id: string; userType: UserType },
    ticketId: unknown
): Promise<boolean> {
    if (typeof ticketId !== "string" || !mongoose.Types.ObjectId.isValid(ticketId)) return false;
    if (!mongoose.Types.ObjectId.isValid(user._id) || !user.userType) return false;
    const userId = String(user._id);

    if (
        user.userType === UserType.SUB_ADMIN &&
        !(await isPermission(userId, UserType.SUB_ADMIN, {
            [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat"],
        }))
    )
        return false;

    // buildTicketSearchQuery reads only req.user and req.query (list filters, not needed here).
    const accessReq = { user: { _id: userId, userType: user.userType }, query: {} } as unknown as Request;
    const searchQuery = await buildTicketSearchQuery(accessReq, user.userType, userId);
    const ticket = await SupportTicket.findOne({
        $and: [searchQuery, { _id: new mongoose.Types.ObjectId(ticketId) }],
    })
        .select("userType")
        .lean();
    if (!ticket) return false;

    if (user.userType === UserType.COMPANY_ROLE && MANAGED_TICKET_CREATOR_TYPES.includes(ticket.userType)) {
        return isPermission(userId, UserType.COMPANY_ROLE, {
            [UserType.COMPANY_ROLE]: ["supervisor_support_ticket_list", "supervisor_support_ticket_view_chat"],
        });
    }
    return true;
}

async function sendMessage(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const { ticketId, message, mediaMessage, msgType } = req.body;
        const { userType, _id: userId } = req.user as UserPayload;
        const findTicket = await validateAndGetTicket(req, userType, userId.toString(), ticketId);
        const isAdminResponse = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);
        const isCompanyResponse = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);
        const isCompanyTicket = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(findTicket.userType);
        const isLowerLevelTicket = [
            UserType.GUARD,
            UserType.SITE_MANAGEMENT,
            UserType.SITE_SUPERVISOR,
        ].includes(findTicket.userType);

        if (userType === UserType.ADMIN && isCompanyAdminTicket(findTicket.userType)) {
            if (!canAdminInteractWithCompanyTicket(findTicket)) {
                return throwError("support.admin_cannot_chat_while_assigned", StatusCodes.FORBIDDEN);
            }
        }

        if (userType === UserType.SUB_ADMIN && isCompanyAdminTicket(findTicket.userType)) {
            const roleId = req.user?.roleId || (await User.findById(userId).select("roleId"))?.roleId;
            if (!subAdminHasAccessToTicket(findTicket, userId.toString(), roleId)) {
                return throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
            }
        }

        if (userType === UserType.COMPANY && isLowerLevelTicket) {
            if (findTicket.reviewStatus === SupportTicketReviewStatus.APPROVED) {
                return throwError("support.company_cannot_chat_after_approval", StatusCodes.FORBIDDEN);
            }
            if (findTicket.reviewStatus === SupportTicketReviewStatus.ESCALATED) {
                const ceoRole = await Role.findOne({
                    userId: new mongoose.Types.ObjectId(companyId.toString()),
                    isDeleted: 0,
                    status: 1,
                    $or: [
                        { roleCode: "CEO" },
                        { roleCode: null, roleName: "CEO" }
                    ]
                }).select("_id");
                
                let ceoUserExists = false;
                if (ceoRole) {
                    const ceoUser = await User.findOne({
                        companyId: new mongoose.Types.ObjectId(companyId.toString()),
                        roleId: ceoRole._id,
                        userType: UserType.COMPANY_ROLE,
                        isDeleted: 0,
                        isActive: 1
                    }).select("_id");
                    if (ceoUser) {
                        ceoUserExists = true;
                    }
                }

                if (ceoUserExists) {
                    return throwError("support.company_cannot_chat_after_escalation", StatusCodes.FORBIDDEN);
                }
            }
        }

        if (isCompanyTicket || isLowerLevelTicket) {
            // Responded when a higher/assignee side replies (not the ticket creator).
            const isSiteAssigneeResponse =
                (userType === UserType.SITE_MANAGEMENT &&
                    findTicket.assignToSiteManagementId?.toString() === userId.toString()) ||
                (userType === UserType.SITE_SUPERVISOR &&
                    findTicket.assignToSiteSupervisorId?.toString() === userId.toString());
            const shouldUpdateStatus =
                (isCompanyTicket && isAdminResponse) ||
                (isLowerLevelTicket && (isCompanyResponse || isSiteAssigneeResponse));

            await SupportTicket.updateOne(
                { _id: ticketId },
                {
                    $set: {
                        status: shouldUpdateStatus ? SupportTicketStatus.RESPONSE : SupportTicketStatus.OPEN,
                    },
                }
            );
        }
        const userFind = await User.findOne({ _id: userId });

        const chatData = await SupportChat.create({
            ticketId,
            senderId: userId,
            message: message || "",
            mediaMessage: mediaMessage || [],
            msgType,
            senderType: userType,
        });
        const ticketObj = {
            _id: chatData?._id,
            ticketId: chatData?.ticketId,
            message: chatData?.message,
            mediaMessage: chatData?.mediaMessage,
            msgType: chatData?.msgType,
            createdAt: new Date(),
            name: userFind?.name || "",
            senderId: chatData?.senderId,
            userData: {
                profileImage: userFind?.profileImage || null,
                name: userFind?.name || "",
                userType: userFind?.userType,
            },
        };
        io.to(String(chatData?.ticketId))?.emit("supportSendMessage", { ticketObj });

        // Send notification
        const recipients = await getSupportMessageRecipients(
            userType,
            findTicket?.userType,
            findTicket?.userId?.toString(),
            findTicket
        );

        await Promise.all(
            recipients.map((target) =>
                sendNotification({
                    senderId: userId.toString(),
                    recipientId: target.id,
                    notificationType: NotificationType.SUPPORT_TICKET_REPLY,
                    ticketId: ticketId.toString(),
                    message: msgType == MessageType.TEXT ? message : "Attachment",
                })
            )
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "support.Message_send");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function chatListMessages(req: Request, res: Response) {
    try {
        const { ticketId } = req.query;
        const { userType, _id: userId } = req.user as UserPayload;
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = (page - 1) * limit;
        let searchQuery: any = {};
        await validateAndGetTicket(req, userType, userId.toString(), ticketId as string);
        searchQuery.ticketId = new mongoose.Types.ObjectId(ticketId as string);

        const pipeline: PipelineStage[] = [
            {
                $match: searchQuery,
            },
            {
                $lookup: {
                    from: "users",
                    localField: "senderId",
                    foreignField: "_id",
                    as: "userData",
                    pipeline: [
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                profileImage: 1,
                                userType: 1,
                            },
                        },
                    ],
                },
            },
            {
                $unwind: {
                    path: "$userData",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    id: 1,
                    ticketId: 1,
                    message: 1,
                    mediaMessage: 1,
                    msgType: 1,
                    createdAt: 1,
                    senderId: 1,
                    senderType: 1,
                    userData: "$userData",
                },
            },
            { $sort: { createdAt: -1 } },
            {
                $facet: {
                    data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
                    total: [{ $count: "count" }],
                },
            },
        ];

        const result = await SupportChat.aggregate(pipeline);
        const messages = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;

        return preparePaginationResponse(StatusCodes.OK, req, res, messages, {
            total,
            page: page || 1,
            limit: limit || total,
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

async function closeTicket(req: Request, res: Response) {
    try {
        const { ticketId } = req.query;
        const { userType, _id: userId } = req.user as UserPayload;

        const findTicket = await validateAndGetTicket(
            req,
            userType,
            userId.toString(),
            ticketId as string
        );

        if (
            userType === UserType.COMPANY &&
            isGuardOrSiteTicket(findTicket.userType) &&
            findTicket.reviewStatus === SupportTicketReviewStatus.APPROVED
        ) {
            return throwError("support.company_cannot_close_approved_ticket", StatusCodes.FORBIDDEN);
        }

        if (userType === UserType.ADMIN && isCompanyAdminTicket(findTicket.userType)) {
            if (!canAdminInteractWithCompanyTicket(findTicket)) {
                return throwError("support.admin_cannot_update_status_while_assigned", StatusCodes.FORBIDDEN);
            }
        }

        if (userType === UserType.SUB_ADMIN && isCompanyAdminTicket(findTicket.userType)) {
            const roleId = req.user?.roleId || (await User.findById(userId).select("roleId"))?.roleId;
            if (!subAdminHasAccessToTicket(findTicket, userId.toString(), roleId)) {
                return throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
            }
        }

        // Site assignee can close only tickets assigned to them.
        if (
            userType === UserType.SITE_MANAGEMENT &&
            findTicket.assignToSiteManagementId?.toString() !== userId.toString()
        ) {
            return throwError("support.Unauthorized_to_close_ticket", StatusCodes.FORBIDDEN);
        }
        if (
            userType === UserType.SITE_SUPERVISOR &&
            findTicket.assignToSiteSupervisorId?.toString() !== userId.toString()
        ) {
            return throwError("support.Unauthorized_to_close_ticket", StatusCodes.FORBIDDEN);
        }

        await SupportTicket.updateOne(
            { _id: ticketId },
            {
                $set: {
                    status: SupportTicketStatus.CLOSE,
                    "resolved.isResolved": true,
                    "resolved.resolvedAt": new Date(),
                    "resolved.resolvedBy": userId,
                },
            }
        );

        if (isGuardOrSiteTicket(findTicket.userType) || isCompanyAdminTicket(findTicket.userType)) {
            const currentStatus = findTicket.reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW;
            await addSupportTicketHistoryLog({
                ticketId: findTicket._id,
                actionBy: { user: userId, userType },
                fromStatus: currentStatus,
                toStatus: currentStatus,
                action: SupportTicketHistoryAction.CLOSED,
            });
        }

        io.to(String(ticketId))?.emit("closeTicket", { ticketId, message: t("support.ticket_is_closed") });
        const recipients = await getSupportTicketCloseNotificationRecipients(
            userType,
            userId.toString(),
            findTicket?.userType,
            findTicket?.userId?.toString(),
            ticketId?.toString()
        );
        await Promise.all(
            recipients.map((rec) =>
                sendNotification({
                    senderId: userId,
                    recipientId: rec.id,
                    notificationType: NotificationType.SUPPORT_TICKET_CLOSE,
                    ticketId: ticketId.toString(),
                })
            )
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "support.Ticket_closed_successfully"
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

export async function getSupportTicketCloseNotificationRecipients(
    senderType: number,
    senderId: string,
    ticketUserType: number,
    ticketUserId: string,
    ticketId: string
): Promise<{ id: string; type: number }[]> {
    const recipients: { id: string; type: number }[] = [];
    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(senderType)) {
        recipients.push({ id: ticketUserId.toString(), type: ticketUserType });
    }

    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(senderType)) {
        let companyId = ticketUserId;
        if ([UserType.COMPANY_ROLE].includes(ticketUserType)) {
            const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
            if (!ticketUser) return recipients;
            companyId = ticketUser.companyId.toString();
        }
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.COMPANY_ROLE, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            recipients.push({ id: supervisor._id.toString(), type: UserType.COMPANY_ROLE });
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    return recipients;
}

export async function getSupportNotificationRecipients(
    userType: number,
    companyId: string
): Promise<{ id: string; type: number }[]> {
    const recipients: { id: string; type: number }[] = [];

    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
        const [admins, subAdmins] = await Promise.all([
            User.find({ userType: UserType.ADMIN, isDeleted: 0 }, "_id"),
            User.find({ userType: UserType.SUB_ADMIN, isActive: 1, isDeleted: 0 }, "_id"),
        ]);
        for (const subAdmin of subAdmins) {
            const hasPerm = await isPermission(subAdmin._id.toString(), UserType.SUB_ADMIN, {
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list"],
            });
            if (hasPerm) {
                recipients.push({ id: subAdmin._id.toString(), type: UserType.SUB_ADMIN });
            }
        }
        recipients.push(...admins.map((a) => ({ id: a._id.toString(), type: UserType.ADMIN })));
    }

    if (
        userType === UserType.GUARD ||
        userType === UserType.SITE_MANAGEMENT ||
        userType === UserType.SITE_SUPERVISOR
    ) {
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.COMPANY_ROLE, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);

        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.COMPANY_ROLE, {
                [UserType.COMPANY_ROLE]: ["supervisor_support_ticket_list"],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.COMPANY_ROLE });
            }
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    return recipients;
}

export async function getSupportMessageRecipients(
    senderType: number,
    ticketUserType: number,
    ticketUserId: string,
    ticket?: {
        reviewStatus?: number | null;
        assignType?: number | null;
        assignToRoleId?: any;
        assignToUserIds?: any[] | null;
        assignToSiteManagementId?: any;
        assignToSiteSupervisorId?: any;
        userType?: number;
    } | null
): Promise<{ id: string; type: number }[]> {
    const recipients: { id: string; type: number }[] = [];

    if (
        [UserType.ADMIN, UserType.SUB_ADMIN].includes(senderType) &&
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(ticketUserType)
    ) {
        let companyId = ticketUserId;
        if ([UserType.COMPANY_ROLE].includes(ticketUserType)) {
            const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
            if (!ticketUser) return recipients;
            companyId = ticketUser.companyId.toString();
        }
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.COMPANY_ROLE, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            recipients.push({ id: supervisor._id.toString(), type: UserType.COMPANY_ROLE });
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    if (
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(senderType) &&
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(ticketUserType)
    ) {
        if (ticket && isAdminTicketAssignedToSupport(ticket)) {
            const adminOwner = await User.findOne({ userType: UserType.ADMIN, isDeleted: 0 }).select(
                "_id"
            );
            if (adminOwner) {
                const assigned = await getAdminAssignmentRecipients({
                    assignToRoleId: ticket.assignToRoleId,
                    assignToUserIds: ticket.assignToUserIds,
                    adminOwnerId: adminOwner._id.toString(),
                });
                recipients.push(...assigned);
            }
        } else {
            const admins = await User.find({ userType: UserType.ADMIN, isDeleted: 0 }, "_id");
            recipients.push(...admins.map((a) => ({ id: a._id.toString(), type: UserType.ADMIN })));
        }
    }

    if (
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(senderType) &&
        isGuardOrSiteTicket(ticketUserType)
    ) {
        recipients.push({ id: ticketUserId, type: ticketUserType });
    }

    if (isGuardOrSiteTicket(senderType) && isGuardOrSiteTicket(ticketUserType)) {
        const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
        const companyId = ticketUser?.companyId.toString();

        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.COMPANY_ROLE, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.COMPANY_ROLE, {
                [UserType.COMPANY_ROLE]: ["supervisor_support_ticket_list"],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.COMPANY_ROLE });
            }
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));

        if (companyId && ticket && POST_APPROVAL_REVIEW_STATUSES.includes(Number(ticket.reviewStatus))) {
            const assignees = await getAssignmentRecipients({
                assignType: ticket.assignType,
                assignToRoleId: ticket.assignToRoleId,
                assignToSiteManagementId: ticket.assignToSiteManagementId,
                assignToSiteSupervisorId: ticket.assignToSiteSupervisorId,
                assignToUserIds: ticket.assignToUserIds,
                companyId,
            });
            recipients.push(...assignees);
        }
    }

    const seen = new Set<string>();
    return recipients.filter((recipient) => {
        if (seen.has(recipient.id)) return false;
        seen.add(recipient.id);
        return true;
    });
}

async function approveTicket(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const { ticketId, assignType, assignTo, assignToUserIds, assignmentNotes } = req.body;
        const { userType, _id: userId } = req.user as UserPayload;

        const resolvedAssignTypeNum = Number(assignType ?? SupportTicketAssignType.ROLE);
        const assignToRoleId =
            resolvedAssignTypeNum === SupportTicketAssignType.ROLE ? assignTo : null;
        const resolvedAssigneeId =
            resolvedAssignTypeNum === SupportTicketAssignType.SITE ||
            resolvedAssignTypeNum === SupportTicketAssignType.SITE_MANAGER
                ? assignTo
                : null;

        const findTicket = await validateAndGetTicket(req, userType, userId.toString(), ticketId);

        if (!isGuardOrSiteTicket(findTicket.userType)) {
            return throwError("support.approve_not_applicable", StatusCodes.BAD_REQUEST);
        }

        if (!canApproveTicket(findTicket)) {
            return throwError("support.ticket_cannot_be_approved", StatusCodes.BAD_REQUEST);
        }

        // Assignment matrix by creator:
        // Guard → Site Supervisor | Site Manager | Company Role
        // Site Supervisor → Site Manager | Company Role
        // Site Management → Company Role only
        const creatorType = findTicket.userType;
        const allowedAssignTypes =
            creatorType === UserType.GUARD
                ? [
                      SupportTicketAssignType.ROLE,
                      SupportTicketAssignType.SITE,
                      SupportTicketAssignType.SITE_MANAGER,
                  ]
                : creatorType === UserType.SITE_SUPERVISOR
                  ? [SupportTicketAssignType.ROLE, SupportTicketAssignType.SITE_MANAGER]
                  : [SupportTicketAssignType.ROLE];

        if (!allowedAssignTypes.includes(resolvedAssignTypeNum)) {
            return throwError("support.invalid_assign_type", StatusCodes.BAD_REQUEST);
        }

        let assignmentRecipients: { id: string; type: number }[] = [];
        const defaultRoleId = findTicket.assignToRoleId?.toString();

        if (resolvedAssignTypeNum === SupportTicketAssignType.ROLE) {
            const resolvedRoleId = assignToRoleId || defaultRoleId;
            if (!resolvedRoleId || !mongoose.Types.ObjectId.isValid(resolvedRoleId)) {
                return throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
            }
            const hasPermission = await validateCompanyRoleSupportPermission(
                resolvedRoleId,
                companyId.toString()
            );
            if (!hasPermission) {
                return throwError("support.role_no_support_permission", StatusCodes.BAD_REQUEST);
            }

            assignmentRecipients = await applyTicketAssignment({
                ticket: findTicket,
                assignType: SupportTicketAssignType.ROLE,
                assignToRoleId: resolvedRoleId,
                assignToUserIds,
                assignmentNotes,
                companyId: companyId.toString(),
                actionBy: { user: userId, userType },
                isApprove: true,
            });
        } else {
            let resolvedAssignToId = resolvedAssigneeId;
            if (!resolvedAssignToId || !mongoose.Types.ObjectId.isValid(resolvedAssignToId)) {
                if (resolvedAssignTypeNum === SupportTicketAssignType.SITE_MANAGER) {
                    let resolvedSiteId: any =
                        creatorType === UserType.SITE_MANAGEMENT
                            ? findTicket.userId
                            : findTicket.defaultSiteManagementId;
                    if (!resolvedSiteId && creatorType === UserType.GUARD) {
                        const defaultSite = await getActiveSiteForGuard(findTicket.userId.toString());
                        resolvedSiteId = defaultSite?._id;
                    }
                    if (!resolvedSiteId && creatorType === UserType.SITE_SUPERVISOR) {
                        const { getSiteSupervisorAssignedSiteIds } = await import(
                            "../../utils/helper/siteSupervisorHelper"
                        );
                        const sites = await getSiteSupervisorAssignedSiteIds(
                            findTicket.userId,
                            companyId
                        );
                        resolvedSiteId = sites[0];
                    }
                    if (!resolvedSiteId) {
                        return throwError("support.no_active_site_for_guard", StatusCodes.BAD_REQUEST);
                    }
                    resolvedAssignToId = resolvedSiteId.toString();
                } else {
                    // Site Supervisor assignment: resolve from guard/SM site supervisors.
                    const { getSiteSupervisorUserIdsForSite } = await import(
                        "../../utils/helper/siteSupervisorHelper"
                    );
                    let siteForSupervisors: any =
                        creatorType === UserType.SITE_MANAGEMENT
                            ? findTicket.userId
                            : findTicket.defaultSiteManagementId;
                    if (!siteForSupervisors && creatorType === UserType.GUARD) {
                        const defaultSite = await getActiveSiteForGuard(findTicket.userId.toString());
                        siteForSupervisors = defaultSite?._id;
                    }
                    if (!siteForSupervisors) {
                        return throwError("support.no_active_site_for_guard", StatusCodes.BAD_REQUEST);
                    }
                    const supervisorIds = await getSiteSupervisorUserIdsForSite(
                        siteForSupervisors,
                        companyId
                    );
                    if (!supervisorIds.length) {
                        return throwError("support.invalid_assign_site", StatusCodes.BAD_REQUEST);
                    }
                    resolvedAssignToId = supervisorIds[0].toString();
                }
            }

            assignmentRecipients = await applyTicketAssignment({
                ticket: findTicket,
                assignType: resolvedAssignTypeNum,
                ...(resolvedAssignTypeNum === SupportTicketAssignType.SITE_MANAGER
                    ? { assignToSiteManagementId: resolvedAssignToId }
                    : { assignToSiteSupervisorId: resolvedAssignToId }),
                assignToUserIds,
                assignmentNotes,
                companyId: companyId.toString(),
                actionBy: { user: userId, userType },
                isApprove: true,
            });
        }

        const notifyRecipients = [
            ...(await getSupportNotificationRecipients(findTicket.userType, companyId.toString())),
            ...assignmentRecipients,
        ];
        const uniqueRecipients = new Map<string, { id: string; type: number }>();
        notifyRecipients.forEach((rec) => uniqueRecipients.set(rec.id, rec));

        await Promise.all(
            assignmentRecipients.map((rec) =>
                sendNotification({
                    senderId: userId.toString(),
                    recipientId: rec.id,
                    notificationType: NotificationType.SUPPORT_TICKET_ASSIGNED,
                    ticketId: ticketId.toString(),
                    message: assignmentNotes,
                })
            )
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "support.Ticket_approved_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function assignTicket(req: Request, res: Response) {
    try {
        const { ticketId, assignType, assignTo, assignToUserIds, assignmentNotes } =
            req.body;
        const { userType, _id: userId } = req.user as UserPayload;

        const findTicket = await validateAndGetTicket(req, userType, userId.toString(), ticketId);

        // Admin assigns Company/Supervisor tickets to Sub Admin role + users
        if (userType === UserType.ADMIN && isCompanyAdminTicket(findTicket.userType)) {
            if (!canAdminAssignCompanyTicket(findTicket)) {
                return throwError("support.ticket_cannot_be_assigned", StatusCodes.BAD_REQUEST);
            }

            const resolvedRoleId =
                Number(assignType) === SupportTicketAssignType.SUB_ADMIN ||
                Number(assignType) === SupportTicketAssignType.ROLE ||
                assignType === undefined
                    ? assignTo
                    : null;

            if (!resolvedRoleId || !mongoose.Types.ObjectId.isValid(resolvedRoleId)) {
                return throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
            }

            const adminOwnerId = (await getSuperAdminId(req)).toString();
            const isReassign = isAdminTicketAssignedToSupport(findTicket);
            const assignmentRecipients = await applyAdminTicketAssignment({
                ticket: findTicket,
                assignToRoleId: resolvedRoleId,
                assignToUserIds,
                assignmentNotes,
                adminOwnerId,
                actionBy: { user: userId, userType },
                isReassign,
            });

            await Promise.all(
                assignmentRecipients.map((rec) =>
                    sendNotification({
                        senderId: userId.toString(),
                        recipientId: rec.id,
                        notificationType: NotificationType.SUPPORT_TICKET_ASSIGNED,
                        ticketId: ticketId.toString(),
                        message: assignmentNotes,
                    })
                )
            );

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "support.Ticket_assigned_successfully"
            );
        }

        const companyId = await getCompanyId(req);
        const assignToRoleId = Number(assignType) === SupportTicketAssignType.ROLE ? assignTo : null;
        const assignToSiteManagementId =
            Number(assignType) === SupportTicketAssignType.SITE_MANAGER ? assignTo : null;
        const assignToSiteSupervisorId =
            Number(assignType) === SupportTicketAssignType.SITE ? assignTo : null;

        if (userType === UserType.COMPANY_ROLE) {
            const roleId = req.user?.roleId || (await User.findById(userId).select("roleId"))?.roleId;
            if (roleId && await checkIfRoleIsCeo(roleId)) {
                if (Number(assignType) === SupportTicketAssignType.ROLE && String(assignToRoleId) === String(roleId)) {
                    return throwError("support.cannot_assign_to_ceo_again", StatusCodes.BAD_REQUEST);
                }
            }
        }

        if (!isGuardOrSiteTicket(findTicket.userType)) {
            return throwError("support.assign_not_applicable", StatusCodes.BAD_REQUEST);
        }

        if (
            findTicket.reviewStatus !== SupportTicketReviewStatus.APPROVED &&
            findTicket.reviewStatus !== SupportTicketReviewStatus.ESCALATED
        ) {
            return throwError("support.ticket_must_be_approved_before_assign", StatusCodes.BAD_REQUEST);
        }

        if (Number(assignType) === SupportTicketAssignType.ROLE) {
            if (!assignToRoleId || !mongoose.Types.ObjectId.isValid(assignToRoleId)) {
                return throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
            }
            const hasPermission = await validateCompanyRoleSupportPermission(assignToRoleId, companyId.toString());
            if (!hasPermission) {
                return throwError("support.role_no_support_permission", StatusCodes.BAD_REQUEST);
            }
        }

        const assignmentRecipients = await applyTicketAssignment({
            ticket: findTicket,
            assignType,
            assignToRoleId,
            assignToSiteManagementId,
            assignToSiteSupervisorId,
            assignToUserIds,
            assignmentNotes,
            companyId: companyId.toString(),
            actionBy: { user: userId, userType },
            isReassign: true,
        });

        await Promise.all(
            assignmentRecipients.map((rec) =>
                sendNotification({
                    senderId: userId.toString(),
                    recipientId: rec.id,
                    notificationType: NotificationType.SUPPORT_TICKET_ASSIGNED,
                    ticketId: ticketId.toString(),
                    message: assignmentNotes,
                })
            )
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "support.Ticket_assigned_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function getEscalationHistory(req: Request, res: Response) {
    try {
        const { ticketId } = req.query;
        const { userType, _id: userId } = req.user as UserPayload;

        await validateAndGetTicket(req, userType, userId.toString(), ticketId as string);

        const ticket = await SupportTicket.findById(ticketId as string)
            .select("history")
            .populate({ path: "history.actionBy", select: "name profileImage userType" })
            .lean();

        const historyEntries = ticket?.history ?? [];

        const assignIds = historyEntries
            .map((h) => h.actionAssign)
            .filter((id): id is mongoose.Types.ObjectId => !!id);

        const assignUserIds = historyEntries
            .map((h: any) => h.actionAssignUser)
            .filter((id: any): id is mongoose.Types.ObjectId => !!id);

        const [users, roles, specificUsers] = await Promise.all([
            User.find({ _id: { $in: assignIds }, isDeleted: 0 }).select("name profileImage").lean(),
            Role.find({ _id: { $in: assignIds }, isDeleted: 0 }).select("roleName").lean(),
            assignUserIds.length > 0
                ? User.find({ _id: { $in: assignUserIds }, isDeleted: 0 }).select("name profileImage").lean()
                : Promise.resolve([]),
        ]);

        const userMap = new Map<string, any>(users.map((u) => [u._id.toString(), u]));
        const roleMap = new Map<string, any>(roles.map((r) => [r._id.toString(), r]));
        const specificUserMap = new Map<string, any>(specificUsers.map((u: any) => [u._id.toString(), u]));

        const resolvedHistory = historyEntries.map((entry) => {
            const resolvedEntry = { ...entry } as any;
            if (entry.actionAssign) {
                const assignIdStr = entry.actionAssign.toString();
                const userMatch = userMap.get(assignIdStr);
                if (userMatch) {
                    resolvedEntry.actionAssign = {
                        name: userMatch.name,
                        type: "site",
                        profileImage: userMatch.profileImage,
                    };
                } else {
                    const roleMatch = roleMap.get(assignIdStr);
                    if (roleMatch) {
                        // Check if a specific user was selected within this role
                        const specificUserId = resolvedEntry.actionAssignUser?.toString?.();
                        const specificUser = specificUserId ? specificUserMap.get(specificUserId) : null;
                        resolvedEntry.actionAssign = {
                            name: roleMatch.roleName,
                            type: "role",
                            profileImage: null,
                            specificUserName: specificUser?.name ?? null,
                        };
                    } else {
                        resolvedEntry.actionAssign = null;
                    }
                }
            } else {
                resolvedEntry.actionAssign = null;
            }
            delete resolvedEntry.actionAssignUser;
            return resolvedEntry;
        });

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "support.Escalation_history_found",
            resolvedHistory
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

const getSupportTicketStatusLabel = (status: number, translate: (key: string) => string) => {
    switch (Number(status)) {
        case SupportTicketStatus.CLOSE:
            return translate("ticket.export.closed") || "Closed";
        case SupportTicketStatus.RESPONSE:
            return translate("ticket.export.responded") || "Responded";
        case SupportTicketStatus.OPEN:
        default:
            return translate("ticket.export.pending") || "Pending";
    }
};

const getSupportTicketReviewStatusLabel = (
    reviewStatus: number | null | undefined,
    translate: (key: string) => string
) => {
    switch (Number(reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW)) {
        case SupportTicketReviewStatus.APPROVED:
            return translate("ticket.export.approved") || "Approved";
        case SupportTicketReviewStatus.ESCALATED:
            return translate("ticket.export.escalated") || "Escalated";
        case SupportTicketReviewStatus.PENDING_REVIEW:
        default:
            return translate("ticket.export.pending") || "Pending";
    }
};

const getSupportTicketAssignedToExportLabel = (
    ticket: any,
    pendingLabel: string,
    adminLabel: string
) => {
    const reviewStatus = ticket?.reviewStatus;
    const isCompanyTicket = isCompanyAdminTicket(ticket?.userType ?? 0);

    // Admin portal company tickets: show Admin until assigned (matches UI)
    if (isCompanyTicket) {
        if (
            reviewStatus === undefined ||
            reviewStatus === null ||
            reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW
        ) {
            return adminLabel;
        }
        if (reviewStatus === SupportTicketReviewStatus.ESCALATED) {
            return ticket?.assignedTo || adminLabel;
        }
    }

    if (
        reviewStatus === undefined ||
        reviewStatus === null ||
        reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW
    ) {
        return ticket?.assignToRoleData?.roleName || pendingLabel;
    }
    if (ticket?.assignedTo) return ticket.assignedTo;
    if (ticket?.assignToRoleData?.roleName) return ticket.assignToRoleData.roleName;
    if (ticket?.assignToSiteSupervisorData?.name) {
        return `Site Supervisor: ${ticket.assignToSiteSupervisorData.name}`;
    }
    if (ticket?.assignToSiteManagementData?.name) {
        return `Site Management: ${ticket.assignToSiteManagementData.name}`;
    }
    return "-";
};

const buildSupportTicketExportSearchQuery = async (req: Request) => {
    const { userType, _id: userId } = req.user as UserPayload;
    const filterUserType = req.query.userType as string;
    const status = req.query.status as string;
    const search = req.query.search as string;
    let searchQuery = await buildTicketSearchQuery(req, userType, userId.toString());

    if (search) {
        const searchConditions = [
            { subject: { $regex: search, $options: "i" } },
            { message: { $regex: search, $options: "i" } },
            { "userData.name": { $regex: search, $options: "i" } },
            { ticketNo: { $regex: search, $options: "i" } },
        ];
        if (searchQuery.$or) {
            const { $or, ...restOfQuery } = searchQuery;
            searchQuery = {
                ...restOfQuery,
                $and: [{ $or }, { $or: searchConditions }],
            };
        } else {
            searchQuery.$or = searchConditions;
        }
    }
    if (filterUserType) {
        const userTypeArray = filterUserType.split(",");
        searchQuery.userType = { $in: userTypeArray.map((type) => +type) };
    } else if (userType === UserType.COMPANY_ROLE) {
        const hasManagedAccess = await isPermission(userId.toString(), UserType.COMPANY_ROLE, {
            [UserType.COMPANY_ROLE]: ["supervisor_support_ticket_list"],
        });
        if (!hasManagedAccess) {
            searchQuery.userType = {
                $in: [UserType.COMPANY, UserType.COMPANY_ROLE],
            };
        }
    }
    if (status) {
        searchQuery.status = { $in: [+status] };
    }
    const reviewStatusFilter = req.query.reviewStatus as string;
    if (reviewStatusFilter !== undefined && reviewStatusFilter !== "") {
        searchQuery.reviewStatus = +reviewStatusFilter;
    }
    const fromDate = (req.query.fromDate as string)?.trim();
    const toDate = (req.query.toDate as string)?.trim();
    if (fromDate || toDate) {
        let zone = "UTC";
        if (userType !== UserType.ADMIN && userType !== UserType.SUB_ADMIN) {
            const companyId = await getCompanyId(req);
            if (companyId) {
                const companyTz = await getCompanyAttendanceTimezone(String(companyId));
                zone = resolveAttendanceZone(companyTz);
            }
        }
        const createdAtFilter: Record<string, Date> = {};
        if (fromDate) {
            createdAtFilter.$gte = moment.tz(fromDate, "YYYY-MM-DD", zone).startOf("day").toDate();
        }
        if (toDate) {
            createdAtFilter.$lte = moment.tz(toDate, "YYYY-MM-DD", zone).endOf("day").toDate();
        }
        searchQuery.createdAt = createdAtFilter;
    }
    return searchQuery;
};

const fetchSupportTicketsForExport = async (req: Request) => {
    const searchQuery = await buildSupportTicketExportSearchQuery(req);
    if (Object.keys(searchQuery).length === 0) return [];

    const pipeline: PipelineStage[] = [
        {
            $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                as: "userData",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            profileImage: 1,
                            userType: 1,
                            isActive: 1,
                            isDeleted: 1,
                        },
                    },
                ],
            },
        },
        { $unwind: { path: "$userData", preserveNullAndEmptyArrays: true } },
        {
            $match: {
                ...searchQuery,
                "userData.isDeleted": { $ne: 1 },
            },
        },
        ...buildSupportTicketAssignmentLookupStages(),
        { $sort: { createdAt: -1 } },
        {
            $project: {
                _id: 0,
                ticketId: "$_id",
                subject: 1,
                status: 1,
                ticketNo: 1,
                createdAt: 1,
                userType: 1,
                userData: "$userData",
                ...buildSupportTicketListProjection(),
            },
        },
    ];

    return SupportTicket.aggregate(pipeline);
};

async function exportSupportTickets(req: Request, res: Response) {
    try {
        const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
        if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
            return prepareErrorResponse(
                req,
                res,
                "ticket.export.invalid_export_type",
                StatusCodes.BAD_REQUEST
            );
        }

        const tickets = await fetchSupportTicketsForExport(req);
        const companyId = await getCompanyId(req);
        const timezone = resolveAttendanceZone(
            await getCompanyAttendanceTimezone(String(companyId))
        );
        const lng = (req.language || req.headers.lang || "en").toString().split("-")[0];
        if (typeof req.i18n?.reloadResources === "function") {
            await req.i18n.reloadResources(lng, "translation");
        }
        const fixedT =
            typeof req.i18n?.getFixedT === "function"
                ? req.i18n.getFixedT(lng, "translation")
                : req.t.bind(req);

        const exportFallbacks: Record<string, string> = {
            "ticket.export.report_title": "Support Ticket Report",
            "ticket.export.date_range_from_till": "from {{from}} to {{to}}",
            "ticket.export.all_time": "(All Time)",
            "ticket.export.generated_on": "Report generated on: {{datetime}}",
            "ticket.export.total_records": "Total records: {{count}}",
            "ticket.export.id": "ID",
            "ticket.export.user_name": "User Name",
            "ticket.export.employee_name": "Employee Name",
            "ticket.export.site_management": "Site Management",
            "ticket.export.site_supervisor": "Site Supervisor",
            "ticket.export.subject": "Subject",
            "ticket.export.ticket_no": "Ticket No",
            "ticket.export.status": "Status",
            "ticket.export.review_status": "Review Status",
            "ticket.export.assigned_to": "Assigned To",
            "ticket.export.created_at": "Created At",
            "ticket.export.no_records": "No support tickets found",
            "ticket.export.pending_approval": "Pending Approval",
            "ticket.export.assigned_to_admin": "Admin",
            "ticket.export.pending": "Pending",
            "ticket.export.closed": "Closed",
            "ticket.export.responded": "Responded",
            "ticket.export.approved": "Approved",
            "ticket.export.escalated": "Escalated",
        };

        const translate = (key: string, options?: Record<string, unknown>): string => {
            const translated = String(fixedT(key, options as any));
            if (translated && translated !== key) return translated;
            const fallback = exportFallbacks[key];
            if (!fallback) return translated || key;
            return fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
                String(options?.[name] ?? "")
            );
        };

        const formatDateTime = (value: Date | string | undefined) => {
            if (!value) return "-";
            const date = moment(value).tz(timezone);
            return date.isValid()
                ? localizeExportDigits(date.locale(lng).format("DD-MM-YYYY HH:mm"), lng)
                : "-";
        };

        const pendingLabel = translate("ticket.export.pending_approval");
        const adminLabel = translate("ticket.export.assigned_to_admin");
        const rows = tickets.map((item: any, index: number) => ({
            id: localizeExportDigits(index + 1, lng),
            userName: item?.userData?.name || "-",
            subject: item?.subject || "-",
            ticketNo: item?.ticketNo || "-",
            assignedTo: getSupportTicketAssignedToExportLabel(item, pendingLabel, adminLabel),
            reviewStatus: getSupportTicketReviewStatusLabel(item?.reviewStatus, translate),
            status: getSupportTicketStatusLabel(item?.status, translate),
            createdAt: formatDateTime(item?.createdAt),
        }));

        const filterUserTypes = String(req.query.userType || "")
            .split(",")
            .map((type) => Number(type.trim()))
            .filter((type) => !Number.isNaN(type));
        const userNameHeaderKey =
            filterUserTypes.length === 1 && filterUserTypes[0] === UserType.SITE_MANAGEMENT
                ? "ticket.export.site_management"
                : filterUserTypes.length === 1 && filterUserTypes[0] === UserType.SITE_SUPERVISOR
                  ? "ticket.export.site_supervisor"
                  : filterUserTypes.length === 1 && filterUserTypes[0] === UserType.GUARD
                    ? "ticket.export.employee_name"
                    : "ticket.export.user_name";

        const owner = await User.findById(
            req.user.userType === UserType.SITE_SUPERVISOR ? req.user._id : companyId
        )
            .select("name")
            .lean();
        const companyName = owner?.name || "Company System";
        const fromDate = req.query.fromDate as string;
        const toDate = req.query.toDate as string;
        const dateFilter =
            fromDate && toDate
                ? translate("ticket.export.date_range_from_till", {
                      from: localizeExportDigits(
                          moment(fromDate).locale(lng).format("DD-MM-YYYY"),
                          lng
                      ),
                      to: localizeExportDigits(moment(toDate).locale(lng).format("DD-MM-YYYY"), lng),
                  })
                : translate("ticket.export.all_time");

        const generatedAt = formatDateTime(new Date());
        const labels = {
            reportTitle: translate("ticket.export.report_title"),
            generatedOn: translate("ticket.export.generated_on", { datetime: generatedAt }),
            totalRecords: translate("ticket.export.total_records", {
                count: localizeExportDigits(rows.length, lng),
            }),
            id: translate("ticket.export.id"),
            userName: translate(userNameHeaderKey),
            subject: translate("ticket.export.subject"),
            ticketNo: translate("ticket.export.ticket_no"),
            assignedTo: translate("ticket.export.assigned_to"),
            reviewStatus: translate("ticket.export.review_status"),
            status: translate("ticket.export.status"),
            createdAt: translate("ticket.export.created_at"),
            noRecords: translate("ticket.export.no_records"),
        };

        const headers = [
            labels.id,
            labels.userName,
            labels.subject,
            labels.ticketNo,
            labels.assignedTo,
            labels.reviewStatus,
            labels.status,
            labels.createdAt,
        ];
        const columnCount = headers.length;

        if (exportType === ExportFormat.EXCEL) {
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet(labels.reportTitle.slice(0, 31));
            [6, 20, 22, 16, 18, 14, 12, 18].forEach((width, index) => {
                sheet.getColumn(index + 1).width = width;
            });
            sheet.addRow([]);
            const companyRow = sheet.addRow([companyName]);
            sheet.mergeCells(companyRow.number, 1, companyRow.number, columnCount);
            companyRow.getCell(1).font = { bold: true, size: 12 };

            const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
            sheet.mergeCells(titleRow.number, 1, titleRow.number, columnCount - 1);
            titleRow.getCell(1).font = { bold: true, size: 10 };
            titleRow.getCell(columnCount).value = labels.totalRecords;
            titleRow.getCell(columnCount).font = { bold: true, size: 10 };
            titleRow.getCell(columnCount).alignment = { horizontal: "right" };

            const generatedRow = sheet.addRow([labels.generatedOn]);
            sheet.mergeCells(generatedRow.number, 1, generatedRow.number, columnCount);
            generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };
            sheet.addRow([]);

            const headerRow = sheet.addRow(headers);
            headerRow.font = { bold: true, size: 10 };
            headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
            headerRow.eachCell((cell) => {
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FFF3F4F6" },
                };
            });

            if (!rows.length) {
                const emptyRow = sheet.addRow([labels.noRecords]);
                sheet.mergeCells(emptyRow.number, 1, emptyRow.number, columnCount);
            } else {
                rows.forEach((row) => {
                    sheet.addRow([
                        row.id,
                        row.userName,
                        row.subject,
                        row.ticketNo,
                        row.assignedTo,
                        row.reviewStatus,
                        row.status,
                        row.createdAt,
                    ]);
                });
            }

            sheet.eachRow((row) => {
                if (row.number > headerRow.number) {
                    row.alignment = { vertical: "middle", wrapText: true };
                }
            });

            const buffer = await workbook.xlsx.writeBuffer();
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="support-ticket-report-${exportFileTimestamp()}.xlsx"`
            );
            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );
            return res.status(StatusCodes.OK).send(buffer);
        }

        const html = await ejs.renderFile(
            path.join(__dirname, "../../views/supportTicketListReport.ejs"),
            {
                rows,
                companyName,
                dateFilter,
                labels,
                isRtl: ["ar", "ur"].includes(lng.split("-")[0].toLowerCase()),
            }
        );
        const browser = await launchPuppeteerBrowser();
        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: "domcontentloaded" });
            const pdfBuffer = await page.pdf({
                format: "A4",
                landscape: true,
                printBackground: true,
            });
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="support-ticket-report-${exportFileTimestamp()}.pdf"`
            );
            res.setHeader("Content-Type", "application/pdf");
            return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
        } finally {
            await browser.close();
        }
    } catch (error: any) {
        console.error("Export support tickets error:", error);
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export default {
    createTicket,
    listOfTicket,
    getTicketData,
    sendMessage,
    chatListMessages,
    closeTicket,
    approveTicket,
    assignTicket,
    getEscalationHistory,
    exportSupportTickets,
};
