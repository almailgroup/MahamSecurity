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
import { MessageType, NotificationType, SupportTicketStatus, UserType } from "../../utils/enum";
import { getCompanyId } from "../../utils/helper/userHelper";
import mongoose, { PipelineStage } from "mongoose";
import { throwError } from "../../utils/handler/errorHandler";
import { Scheduling } from "../../models/schedulingModel";
import moment from "moment";
import { io } from "../../server";
import { sendNotification } from "../notification/notificationController";
import { isPermission } from "../../middlewares/userPermission";
import { t } from "../../i18n/i18n";

async function createTicket(req: Request, res: Response) {
    const companyId = await getCompanyId(req);
    const { subject, message, mediaMessage, msgType } = req.body;
    const { userType, _id: userId } = req.user as UserPayload;
    let ticketNo = new Date().getTime();
    const ticketData = await SupportTicket.create({
        userId,
        userType,
        subject,
        message,
        mediaMessage,
        ticketNo,
        msgType,
    });
    const chatData = await SupportChat.create({
        ticketId: ticketData?._id,
        senderId: userId,
        message,
        mediaMessage,
        msgType,
    });

    // Send notification
    const recipients = await getSupportNotificationRecipients(userType, companyId.toString());
    await Promise.all(
        recipients.map((rec) =>
            sendNotification({
                senderId: userId,
                recipientId: rec.id,
                notificationType: NotificationType.SUPPORT_TICKET_CREATED,
                ticketId: ticketData._id.toString(),
            })
        )
    );

    return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "support.Ticket_created_successfully"
    );
}

async function buildTicketSearchQuery(req: Request, userType: UserType, userId: string) {
    let searchQuery: any = {};

    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
        searchQuery.userType = { $in: [UserType.COMPANY, UserType.SUPERVISOR] };
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
        const companyId: any = await getCompanyId(req);
        const companyUsers = await User.find({
            companyId: companyId,
            isDeleted: 0,
        }).select("_id");
        const companyUserIds = companyUsers?.length != 0 ? companyUsers.map((u) => u._id) : [];

        searchQuery.userId = { $in: [...companyUserIds, new mongoose.Types.ObjectId(companyId)] };
        searchQuery.userType = {
            $in: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES, UserType.GUARD],
        };
    } else if ([UserType.SITES].includes(userType)) {
        const guardDateConditions = await getRunningSchedules(userId, "userId");

        // Base conditions that must always be true
        const baseConditions = {
            userId: new mongoose.Types.ObjectId(userId),
            userType: UserType.SITES,
        };

        if (guardDateConditions && guardDateConditions.length > 0) {
            // If we have date conditions, use $or to match either base conditions OR date conditions
            searchQuery = {
                $or: [baseConditions, { $or: guardDateConditions }],
            };
        } else {
            // If no date conditions, just use base conditions
            searchQuery = baseConditions;
        }
    } else if ([UserType.GUARD].includes(userType)) {
        searchQuery.userId = { $in: [new mongoose.Types.ObjectId(userId)] };
        searchQuery.userType = { $in: [UserType.GUARD] };
    }

    return searchQuery;
}

export async function getRunningSchedules(userId: string | mongoose.Types.ObjectId, field: string) {
    const activeSchedules = await Scheduling.find({
        siteId: userId,
        isDeleted: 0,
        isCancel: 1,
    }).lean();

    return activeSchedules
        .filter((s) => s.guardId && s.fromDate && s.toDate)
        .map((s) => {
            const dateCondition = {
                createdAt: {
                    $gte: moment(s.fromDate).startOf("day").utc().toDate(),
                    $lte: moment(s.toDate).endOf("day").utc().toDate(),
                },
            };

            return field === "senderId" ? dateCondition : { [field]: s.guardId, ...dateCondition };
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
        const searchQuery = await buildTicketSearchQuery(req, userType, userId.toString());
        if (search) {
            searchQuery.$or = [
                { subject: { $regex: search, $options: "i" } },
                { message: { $regex: search, $options: "i" } },
                { "userData.name": { $regex: search, $options: "i" } },
                { ticketNo: { $regex: search, $options: "i" } },
            ];
        }
        if (filterUserType) {
            const userTypeArray = filterUserType?.split(",");
            searchQuery.userType = { $in: userTypeArray?.map((type) => +type) };
        }
        if (status) {
            searchQuery.status = { $in: [+status] };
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
                $match: searchQuery,
            },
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

        return preparePaginationResponse(StatusCodes.OK, req, res, tickets, {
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
                },
            },
        ]);

        if (!ticketDetails) {
            return throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "support.Ticket_details_found",
            ticketDetails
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
    searchQuery._id = new mongoose.Types.ObjectId(ticketId);
    const findTicket = await SupportTicket.findOne(searchQuery);
    if (!findTicket) {
        throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
    }

    return findTicket;
}

async function sendMessage(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const { ticketId, message, mediaMessage, msgType } = req.body;
        const { userType, _id: userId } = req.user as UserPayload;
        const findTicket = await validateAndGetTicket(req, userType, userId.toString(), ticketId);
        const isAdminResponse = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);
        const isCompanyResponse = [UserType.COMPANY, UserType.SUPERVISOR].includes(userType);
        const isCompanyTicket = [UserType.COMPANY, UserType.SUPERVISOR].includes(findTicket.userType);
        const isLowerLevelTicket = [UserType.GUARD, UserType.SITES].includes(findTicket.userType);

        if (userType === UserType.SITES) {
            const ticket = await SupportTicket.findOne({ _id: ticketId, userId: userId });
            if (!ticket) throwError("support.Ticket_not_found", StatusCodes.NOT_FOUND);
        }

        if (isCompanyTicket || isLowerLevelTicket) {
            const shouldUpdateStatus =
                (isCompanyTicket && isAdminResponse) || (isLowerLevelTicket && isCompanyResponse);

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
            message,
            mediaMessage,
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
            name: userFind.name,
            senderId: chatData?.senderId,
            userData: {
                profileImage: userFind?.profileImage || null,
                name: userFind?.name,
                userType: userFind?.userType,
            },
        };
        io.to(String(chatData?.ticketId))?.emit("supportSendMessage", { ticketObj });

        // Send notification
        const recipients = await getSupportMessageRecipients(
            userType,
            findTicket?.userType,
            findTicket?.userId?.toString()
        );
        console.log(recipients);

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

        if (userType === UserType.SITES) {
            const ticket = await SupportTicket.findOne({ _id: ticketId, userId: userId });
            if (!ticket) searchQuery.$or = [...(await getRunningSchedules(userId, "senderId"))];
        }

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

        await SupportTicket.updateOne(
            { _id: ticketId },
            { $set: { status: SupportTicketStatus.CLOSE } }
        );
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
    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(senderType)) {
        recipients.push({ id: ticketUserId.toString(), type: ticketUserType });
    }

    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(senderType)) {
        let companyId = ticketUserId;
        if ([UserType.SUPERVISOR].includes(ticketUserType)) {
            const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
            if (!ticketUser) return recipients;
            companyId = ticketUser.companyId.toString();
        }
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.SUPERVISOR, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.SUPERVISOR, {
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.SUPERVISOR });
            }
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

    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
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

    if (userType === UserType.GUARD || userType === UserType.SITES) {
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.SUPERVISOR, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);

        // Check permission for each supervisor
        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.SUPERVISOR, {
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.SUPERVISOR });
            }
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    return recipients;
}

export async function getSupportMessageRecipients(
    senderType: number,
    ticketUserType: number,
    ticketUserId: string
): Promise<{ id: string; type: number }[]> {
    const recipients: { id: string; type: number }[] = [];

    if (
        [UserType.ADMIN, UserType.SUB_ADMIN].includes(senderType) &&
        [UserType.COMPANY, UserType.SUPERVISOR].includes(ticketUserType)
    ) {
        let companyId = ticketUserId;
        if ([UserType.SUPERVISOR].includes(ticketUserType)) {
            const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
            if (!ticketUser) return recipients;
            companyId = ticketUser.companyId.toString();
        }
        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.SUPERVISOR, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.SUPERVISOR, {
                [UserType.SUPERVISOR]: [
                    "supervisor_support_ticket_list",
                    "supervisor_support_ticket_view_chat",
                ],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.SUPERVISOR });
            }
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    if (
        [UserType.COMPANY, UserType.SUPERVISOR].includes(senderType) &&
        [UserType.COMPANY, UserType.SUPERVISOR].includes(ticketUserType)
    ) {
        const [admins, subAdmins] = await Promise.all([
            User.find({ userType: UserType.ADMIN, isDeleted: 0 }, "_id"),
            User.find({ userType: UserType.SUB_ADMIN, isActive: 1, isDeleted: 0 }, "_id"),
        ]);
        for (const subAdmin of subAdmins) {
            const hasPerm = await isPermission(subAdmin._id.toString(), UserType.SUB_ADMIN, {
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat"],
            });
            if (hasPerm) {
                recipients.push({ id: subAdmin._id.toString(), type: UserType.SUB_ADMIN });
            }
        }
        recipients.push(...admins.map((a) => ({ id: a._id.toString(), type: UserType.ADMIN })));
    }

    if (
        [UserType.COMPANY, UserType.SUPERVISOR].includes(senderType) &&
        [UserType.GUARD, UserType.SITES].includes(ticketUserType)
    ) {
        recipients.push({ id: ticketUserId, type: ticketUserType });
    }

    if (
        [UserType.GUARD, UserType.SITES].includes(senderType) &&
        [UserType.GUARD, UserType.SITES].includes(ticketUserType)
    ) {
        const ticketUser = await User.findOne({ _id: ticketUserId }, "companyId");
        const companyId = ticketUser?.companyId.toString();

        const [companies, supervisors] = await Promise.all([
            User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id"),
            User.find(
                { companyId, userType: UserType.SUPERVISOR, isActive: 1, isDeleted: 0 },
                "_id roleId"
            ),
        ]);
        for (const supervisor of supervisors) {
            const hasPerm = await isPermission(supervisor._id.toString(), UserType.SUPERVISOR, {
                [UserType.SUPERVISOR]: [
                    "supervisor_support_ticket_list",
                    "supervisor_support_ticket_view_chat",
                ],
            });
            if (hasPerm) {
                recipients.push({ id: supervisor._id.toString(), type: UserType.SUPERVISOR });
            }
        }
        recipients.push(...companies.map((a) => ({ id: a._id.toString(), type: UserType.COMPANY })));
    }

    return recipients;
}

export default {
    createTicket,
    listOfTicket,
    getTicketData,
    sendMessage,
    chatListMessages,
    closeTicket,
};
