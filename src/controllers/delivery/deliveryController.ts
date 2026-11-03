import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Delivery } from "../../models/deliveryModel";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import { UserPayload } from "../../utils/interface/user";
import {
    DeliveryActivityAction,
    DeliveryOrigin,
    DeliveryStatus,
    NotificationType,
    UserType,
} from "../../utils/enum";
import { throwError } from "../../utils/handler/errorHandler";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
    deliveryPopulate,
    ensureDeliveryTypes,
    findDeliveryGuardRecipients,
    getGuardShiftState,
    isClientActor,
    notifyDeliveryUsers,
    resolveDeliveryTypeId,
} from "../../utils/helper/deliveryHelper";

type DeliveryDocInput = {
    name?: string;
    description?: string;
    type?: string;
    fileUrl?: string;
    url?: string;
    path?: string;
    size?: string | number | null;
    thumbnail?: string | null;
};

const normalizeDocuments = (documents?: DeliveryDocInput[] | null) => {
    if (!Array.isArray(documents)) return [];
    return documents
        .map((document) => ({
            name: String(document?.name || "file").trim(),
            description: String(document?.description || "").trim(),
            type: String(document?.type || "").trim(),
            fileUrl: String(document?.fileUrl || document?.url || document?.path || "").trim(),
            size: document?.size == null ? "" : String(document.size),
            thumbnail: document?.thumbnail ? String(document.thumbnail) : null,
        }))
        .filter((document) => Boolean(document.fileUrl));
};

const actorFromRequest = (req: Request) => {
    const user = req.user as UserPayload;
    return {
        userId: new mongoose.Types.ObjectId(String(user._id)),
        userType: Number(user.userType),
    };
};

const activityEntry = (
    action: DeliveryActivityAction,
    userId: mongoose.Types.ObjectId,
    userType: number,
    comment = "",
    documents: ReturnType<typeof normalizeDocuments> = []
) => ({
    action,
    actorId: userId,
    actorType: userType,
    comment,
    documents,
});

const assertFutureExpected = async (companyId: unknown, value: Date | null, required: boolean) => {
    if (!value || Number.isNaN(value.getTime())) {
        if (required) throwError("delivery.expected_required", StatusCodes.BAD_REQUEST);
        return null;
    }
    const timezone = (await getCompanyAttendanceTimezone(companyId as mongoose.Types.ObjectId)) || "UTC";
    if (moment(value).isBefore(moment.tz(timezone))) {
        throwError("delivery.expected_past", StatusCodes.BAD_REQUEST);
    }
    return value;
};

const assertHasProof = (comment: string, documents: { fileUrl: string }[]) => {
    if (!comment.trim()) {
        throwError("delivery.comment_required", StatusCodes.BAD_REQUEST);
    }
    if (documents.length === 0) {
        throwError("delivery.attachment_required", StatusCodes.BAD_REQUEST);
    }
};

const loadGuardSite = async (userId: mongoose.Types.ObjectId) => {
    const profile = await Guard.findOne({ user: userId }).select("siteManagementId").lean();
    if (!profile?.siteManagementId) {
        throwError("delivery.guard_site_missing", StatusCodes.BAD_REQUEST);
    }
    return profile.siteManagementId;
};

const buildListFilter = async (req: Request) => {
    const { userId, userType } = actorFromRequest(req);
    const companyId = await getCompanyId(req);
    await ensureDeliveryTypes(companyId);
    const filter: Record<string, unknown> = { companyId, isDeleted: 0 };

    if (userType === UserType.GUARD) {
        filter.siteManagementId = await loadGuardSite(userId);
    } else if (userType === UserType.SITE_MANAGEMENT) {
        filter.siteManagementId = userId;
    } else if (userType === UserType.SITE_SUPERVISOR) {
        const siteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
        filter.siteManagementId = { $in: siteIds };
    } else if (userType !== UserType.COMPANY && userType !== UserType.COMPANY_ROLE) {
        throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
    }

    return { filter, userId, userType, companyId };
};

const loadScopedDelivery = async (req: Request, deliveryId: string) => {
    if (!mongoose.Types.ObjectId.isValid(deliveryId)) {
        throwError("delivery.invalid_id", StatusCodes.BAD_REQUEST);
    }
    const { filter } = await buildListFilter(req);
    const delivery = await Delivery.findOne({ ...filter, _id: deliveryId });
    if (!delivery) throwError("delivery.not_found", StatusCodes.NOT_FOUND);
    return delivery;
};

const presentDelivery = async (deliveryId: mongoose.Types.ObjectId | string) =>
    Delivery.findById(deliveryId).populate(deliveryPopulate).lean();

const notifyGuards = async (
    siteManagementId: string,
    companyId: string,
    senderId: string,
    deliveryId: string,
    message: string,
    notificationType: NotificationType,
    guardIds?: string[]
) => {
    const recipients =
        guardIds && guardIds.length
            ? guardIds
            : await findDeliveryGuardRecipients(siteManagementId, companyId);
    console.log(
        `[Delivery] notifyGuards type=${notificationType} delivery=${deliveryId} recipients=${recipients.length}`,
        recipients
    );
    await notifyDeliveryUsers(recipients, {
        senderId,
        notificationType,
        title: "Expected delivery",
        message,
        deliveryId,
        siteManagementId,
    });
};

const createDelivery = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        const companyId = await getCompanyId(req);
        const comment = String(req.body.comment || "").trim();
        const documents = normalizeDocuments(req.body.documents);
        const deliveryType = await resolveDeliveryTypeId(
            companyId,
            req.body.deliveryType || req.body.kind
        );
        const expectedAt = req.body.expectedAt ? new Date(req.body.expectedAt) : null;
        assertHasProof(comment, documents);

        if (userType === UserType.GUARD) {
            const siteManagementId = await loadGuardSite(userId);
            const delivery = await Delivery.create({
                companyId,
                siteManagementId,
                guardId: userId,
                createdById: userId,
                createdByType: UserType.GUARD,
                origin: DeliveryOrigin.WALK_IN,
                deliveryType,
                status: DeliveryStatus.RECEIVED,
                comment,
                documents,
                activities: [
                    activityEntry(DeliveryActivityAction.RECEIVED, userId, userType, comment, documents),
                ],
            });
            await notifyDeliveryUsers([String(siteManagementId)], {
                senderId: String(userId),
                notificationType: NotificationType.DELIVERY_SUBMITTED,
                title: "Delivery received",
                message: "A security guard reported a delivery that has been received.",
                deliveryId: String(delivery._id),
                siteManagementId: String(siteManagementId),
                guardId: String(userId),
            });
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "delivery.created",
                await presentDelivery(delivery._id)
            );
        }

        if (!isClientActor(userType)) {
            throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        }

        const expectedDate = await assertFutureExpected(companyId, expectedAt, true);
        const recipients = await findDeliveryGuardRecipients(String(userId), String(companyId));
        if (!recipients.length) throwError("delivery.no_guard_available", StatusCodes.BAD_REQUEST);

        const delivery = await Delivery.create({
            companyId,
            siteManagementId: userId,
            guardId: null,
            createdById: userId,
            createdByType: UserType.SITE_MANAGEMENT,
            origin: DeliveryOrigin.EXPECTED,
            deliveryType,
            status: DeliveryStatus.WAITING_FOR_GUARD,
            comment,
            expectedAt: expectedDate,
            documents,
            activities: [activityEntry(DeliveryActivityAction.CREATED, userId, userType, comment, documents)],
        });
        // Reuse the same guard list used for the availability check
        await notifyGuards(
            String(userId),
            String(companyId),
            String(userId),
            String(delivery._id),
            "Site management is expecting a delivery. Please accept it.",
            NotificationType.DELIVERY_EXPECTED,
            recipients
        );
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.created",
            await presentDelivery(delivery._id)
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

const listDeliveries = async (req: Request, res: Response) => {
    try {
        const { filter, companyId, userType } = await buildListFilter(req);
        const page = Math.max(parseInt(String(req.query.page || "1"), 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(String(req.query.limit || "10"), 10) || 10, 1), 100);
        const status = Number(req.query.status);
        const search = String(req.query.search || "").trim();
        const deliveryType = String(req.query.deliveryType || "").trim();
        const siteManagementId = String(req.query.siteManagementId || "").trim();
        const fromDate = String(req.query.fromDate || "").trim();
        const toDate = String(req.query.toDate || "").trim();

        if (Object.values(DeliveryStatus).includes(status)) {
            filter.status = status;
        }
        if (deliveryType && mongoose.Types.ObjectId.isValid(deliveryType)) {
            filter.deliveryType = new mongoose.Types.ObjectId(deliveryType);
        }
        if (
            siteManagementId &&
            mongoose.Types.ObjectId.isValid(siteManagementId) &&
            userType !== UserType.SITE_MANAGEMENT &&
            userType !== UserType.GUARD
        ) {
            const siteObjectId = new mongoose.Types.ObjectId(siteManagementId);
            const scopedSites = filter.siteManagementId as
                | { $in?: mongoose.Types.ObjectId[] }
                | mongoose.Types.ObjectId
                | undefined;
            if (
                scopedSites &&
                typeof scopedSites === "object" &&
                "$in" in scopedSites &&
                Array.isArray(scopedSites.$in)
            ) {
                const allowed = scopedSites.$in.some((id) => String(id) === siteManagementId);
                if (allowed) filter.siteManagementId = siteObjectId;
            } else {
                filter.siteManagementId = siteObjectId;
            }
        }
        if (search) {
            filter.comment = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        }
        if (fromDate || toDate) {
            const zone = (await getCompanyAttendanceTimezone(companyId)) || "UTC";
            const createdAt: { $gte?: Date; $lte?: Date } = {};
            if (fromDate) {
                createdAt.$gte = moment.tz(fromDate, "YYYY-MM-DD", true, zone).startOf("day").toDate();
            }
            if (toDate) {
                createdAt.$lte = moment.tz(toDate, "YYYY-MM-DD", true, zone).endOf("day").toDate();
            }
            if (createdAt.$gte || createdAt.$lte) {
                filter.createdAt = createdAt;
            }
        }

        const [total, data] = await Promise.all([
            Delivery.countDocuments(filter),
            Delivery.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .populate(deliveryPopulate)
                .lean(),
        ]);

        return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
            total,
            page,
            limit,
            totalPages: Math.max(Math.ceil(total / limit), 1),
        });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

const getDeliveryDetails = async (req: Request, res: Response) => {
    try {
        await ensureDeliveryTypes(await getCompanyId(req));
        const delivery = await loadScopedDelivery(req, String(req.query.deliveryId || ""));
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.fetched",
            await presentDelivery(delivery._id)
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

const acceptDelivery = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        if (userType !== UserType.GUARD) throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        const siteManagementId = await loadGuardSite(userId);
        const comment = String(req.body.comment || "").trim();
        const delivery = await Delivery.findOneAndUpdate(
            {
                _id: req.body.deliveryId,
                siteManagementId,
                status: DeliveryStatus.WAITING_FOR_GUARD,
                isDeleted: 0,
            },
            {
                $set: {
                    status: DeliveryStatus.EXPECTED,
                    guardId: userId,
                    // Start reminder clock from accept — null would notify the accepting guard immediately
                    lastRemindedAt: new Date(),
                },
                $push: {
                    activities: activityEntry(DeliveryActivityAction.ACCEPTED, userId, userType, comment),
                },
            },
            { new: true }
        );
        if (!delivery) throwError("delivery.not_waiting", StatusCodes.BAD_REQUEST);

        // Notify site management only — accepting guard must not receive this
        await notifyDeliveryUsers([String(delivery.siteManagementId)], {
            senderId: String(userId),
            notificationType: NotificationType.DELIVERY_ACCEPTED,
            title: "Delivery accepted",
            message: "A security guard accepted the expected delivery.",
            deliveryId: String(delivery._id),
            siteManagementId: String(delivery.siteManagementId),
        });
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.accepted",
            await presentDelivery(delivery._id)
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

const markReceived = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        if (userType !== UserType.GUARD) throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        const comment = String(req.body.comment || "").trim();
        const documents = normalizeDocuments(req.body.documents);
        if (!comment || documents.length === 0) {
            throwError(documents.length === 0 ? "delivery.attachment_required" : "delivery.comment_required", StatusCodes.BAD_REQUEST);
        }

        const delivery = await Delivery.findOneAndUpdate(
            {
                _id: req.body.deliveryId,
                guardId: userId,
                status: DeliveryStatus.EXPECTED,
                isDeleted: 0,
            },
            {
                $set: {
                    status: DeliveryStatus.RECEIVED,
                    documents,
                    lastRemindedAt: null,
                },
                $push: {
                    activities: activityEntry(
                        DeliveryActivityAction.RECEIVED,
                        userId,
                        userType,
                        comment,
                        documents
                    ),
                },
            },
            { new: true }
        );
        if (!delivery) throwError("delivery.cannot_receive", StatusCodes.BAD_REQUEST);

        await notifyDeliveryUsers([String(delivery.siteManagementId)], {
            senderId: String(userId),
            notificationType: NotificationType.DELIVERY_RECEIVED,
            title: "Delivery received",
            message: "The security guard marked the delivery as received.",
            deliveryId: String(delivery._id),
            siteManagementId: String(delivery.siteManagementId),
            guardId: String(userId),
        });
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.received",
            await presentDelivery(delivery._id)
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

const reviewDelivery = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        if (!isClientActor(userType)) throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        const comment = String(req.body.comment || "").trim();
        if (!comment) throwError("delivery.handling_comment_required", StatusCodes.BAD_REQUEST);

        const delivery = await Delivery.findOneAndUpdate(
            {
                _id: req.body.deliveryId,
                siteManagementId: userId,
                status: DeliveryStatus.RECEIVED,
                isDeleted: 0,
            },
            {
                $set: {
                    status: DeliveryStatus.APPROVED,
                },
                $push: {
                    activities: activityEntry(DeliveryActivityAction.APPROVED, userId, userType, comment),
                },
            },
            { new: true }
        );
        if (!delivery) throwError("delivery.cannot_review", StatusCodes.BAD_REQUEST);

        await notifyDeliveryUsers([String(delivery.guardId || "")], {
            senderId: String(userId),
            notificationType: NotificationType.DELIVERY_APPROVED,
            title: "Delivery approved",
            message: comment,
            deliveryId: String(delivery._id),
            siteManagementId: String(delivery.siteManagementId),
            guardId: String(delivery.guardId || ""),
        });
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.approved",
            await presentDelivery(delivery._id)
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

const closeDelivery = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        if (!isClientActor(userType)) throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        const comment = String(req.body.comment || "").trim();

        const delivery = await Delivery.findOneAndUpdate(
            {
                _id: req.body.deliveryId,
                siteManagementId: userId,
                status: { $in: [DeliveryStatus.RECEIVED, DeliveryStatus.APPROVED] },
                isDeleted: 0,
            },
            {
                $set: {
                    status: DeliveryStatus.COMPLETED,
                    closedBy: userId,
                    closedAt: new Date(),
                },
                $push: {
                    activities: activityEntry(DeliveryActivityAction.COMPLETED, userId, userType, comment),
                },
            },
            { new: true }
        );
        if (!delivery) throwError("delivery.cannot_close", StatusCodes.BAD_REQUEST);

        await notifyDeliveryUsers([String(delivery.guardId || "")], {
            senderId: String(userId),
            notificationType: NotificationType.DELIVERY_COMPLETED,
            title: "Delivery completed",
            message: comment || "The delivery has been completed.",
            deliveryId: String(delivery._id),
            siteManagementId: String(delivery.siteManagementId),
            guardId: String(delivery.guardId || ""),
        });
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.closed",
            await presentDelivery(delivery._id)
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

const assignDelivery = async (req: Request, res: Response) => {
    try {
        const { userId, userType } = actorFromRequest(req);
        if (userType !== UserType.GUARD) throwError("delivery.not_allowed", StatusCodes.FORBIDDEN);
        const toGuardId = String(req.body.toGuardId || "");
        if (toGuardId === String(userId)) throwError("delivery.guard_not_on_site", StatusCodes.BAD_REQUEST);

        const delivery = await Delivery.findOne({
            _id: req.body.deliveryId,
            guardId: userId,
            status: DeliveryStatus.EXPECTED,
            isDeleted: 0,
        });
        if (!delivery) throwError("delivery.cannot_assign", StatusCodes.BAD_REQUEST);

        const shiftState = await getGuardShiftState(
            String(userId),
            String(delivery.siteManagementId),
            String(delivery.companyId)
        );
        if (shiftState !== "off") throwError("delivery.shift_not_ended", StatusCodes.BAD_REQUEST);

        const [assignee, profile] = await Promise.all([
            User.findOne({
                _id: toGuardId,
                userType: UserType.GUARD,
                companyId: delivery.companyId,
                isActive: 1,
                isDeleted: 0,
            }).select("_id"),
            Guard.findOne({
                user: toGuardId,
                siteManagementId: delivery.siteManagementId,
            }).select("_id"),
        ]);
        if (!assignee || !profile) throwError("delivery.guard_not_on_site", StatusCodes.BAD_REQUEST);

        const comment = String(req.body.comment || "").trim();
        delivery.guardId = new mongoose.Types.ObjectId(toGuardId);
        // Restart 30-min reminder clock for the new guard (null = immediate reminder)
        delivery.lastRemindedAt = new Date();
        delivery.activities.push(
            activityEntry(DeliveryActivityAction.ASSIGNED, userId, userType, comment) as any
        );
        await delivery.save();

        await notifyDeliveryUsers([toGuardId], {
            senderId: String(userId),
            notificationType: NotificationType.DELIVERY_ASSIGNED,
            title: "Delivery assigned",
            message: "A delivery was assigned to you. Mark it received when the parcel arrives.",
            deliveryId: String(delivery._id),
            siteManagementId: String(delivery.siteManagementId),
            guardId: toGuardId,
        });
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "delivery.assigned",
            await presentDelivery(delivery._id)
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
    createDelivery,
    listDeliveries,
    getDeliveryDetails,
    acceptDelivery,
    markReceived,
    reviewDelivery,
    closeDelivery,
    assignDelivery,
};
