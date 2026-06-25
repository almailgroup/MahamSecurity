import { Request, Response } from "express";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import mongoose from "mongoose";
import { UserPayload } from "../../utils/interface/user";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import { Feedback } from "../../models/feedback.model";
import { isEmpty } from "lodash";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { normalizeJoinDateToStoredInstant } from "../../utils/helper/attendanceDateHelper";
import { Guard } from "../../models/guardModel";

// CREATE FEEDBACK
export const createAndUpdateFeedback = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { feedbackId, title, description, date, document } = req.body;

        let guardId = null;
        let siteId = null;
        let companyId = null;
        let adminId = null;

        if (userType === UserType.GUARD) {
            const guardData = await Guard.findOne({ user: new mongoose.Types.ObjectId(loginUserId) }).select("_id siteId companyId user");
            if (!guardData) { return await prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND); }
            guardId = guardData.user;
            siteId = guardData.siteId;
            companyId = guardData.companyId;
        } else if (userType === UserType.SITES) {
            const siteUser: any = await User.findById(loginUserId).select("_id companyId");
            if (!siteUser) { return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND); }
            siteId = loginUserId;
            companyId = siteUser.companyId;
        } else if (userType === UserType.COMPANY) {
            const companyData = await User.findOne({ _id: new mongoose.Types.ObjectId(loginUserId), }).select("_id");
            if (!companyData) { return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND); }
            companyId = companyData._id;
        } else if (userType === UserType.ADMIN) {
            const adminData = await User.findOne({ _id: new mongoose.Types.ObjectId(loginUserId), }).select("_id");
            if (!adminData) { return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND); }
            adminId = adminData._id;
        }

        let normalizedDate = date;
        if (date !== undefined && date !== null && date !== "") {
            if (companyId) {
                const attendanceTz = await getCompanyAttendanceTimezone(companyId.toString());
                normalizedDate = normalizeJoinDateToStoredInstant(date, attendanceTz);
            }
        }

        if (feedbackId) {
            const existingFeedback = await Feedback.findOne({
                _id: feedbackId,
                createdBy: loginUserId,
                createdByType: userType,
                isDeleted: 0,
            });
            if (!existingFeedback) { return await prepareErrorResponse(req, res, "feedback.feedback_not_found", StatusCodes.NOT_FOUND); }

            existingFeedback.title = title;
            existingFeedback.description = description;

            if (date !== undefined && date !== null && date !== "") {
                existingFeedback.date = normalizedDate;
            }

            if (document !== undefined) {
                existingFeedback.document = document;
            }
            await existingFeedback.save();

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "feedback.feedback_updated");
        } else {
            const newFeedback = new Feedback({
                guardId,
                siteId,
                companyId,
                adminId,
                title,
                description,
                date: normalizedDate,
                document: document || [],
                createdBy: loginUserId,
                createdByType: userType,
            });

            await newFeedback.save();

            return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "feedback.feedback_added");
        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// GET All FEEDBACKS
export const getFeedbacks = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType: loginUserType } = req.user as UserPayload;

        const page  = parseInt(req.query.page  as string);
        const limit = parseInt(req.query.limit as string);
        const skip  = page && limit ? (page - 1) * limit : 0;
        const search         = (req.query.search   as string)?.trim();
        const userTypeFilter = req.query.userType as string; // optional filter by createdByType

        // ── Build scope filter based on who is logged in ──────────────────────
        const scopeFilter: any = { isDeleted: 0 };

        if (loginUserType === UserType.ADMIN || loginUserType === UserType.SUB_ADMIN) {
            // Admin/SubAdmin see everything — no extra scope filter
        } else if (loginUserType === UserType.COMPANY) {
            const siteIds  = await User.find({ companyId: userId, userType: UserType.SITES, isDeleted: 0 }).distinct("_id");
            const guardIds = await Guard.find({ companyId: new mongoose.Types.ObjectId(userId.toString()) }).distinct("user");
            scopeFilter.$or = [
                { companyId: new mongoose.Types.ObjectId(userId.toString()) },
                { siteId:    { $in: siteIds } },
                { guardId:   { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.SUPERVISOR) {
            const companyId = await getCompanyId(req);
            const siteIds  = await User.find({ companyId, userType: UserType.SITES, isDeleted: 0 }).distinct("_id");
            const guardIds = await Guard.find({ companyId: new mongoose.Types.ObjectId(companyId.toString()) }).distinct("user");
            scopeFilter.$or = [
                { companyId: new mongoose.Types.ObjectId(companyId.toString()) },
                { siteId:    { $in: siteIds } },
                { guardId:   { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.SITES) {
            const guardIds = await Guard.find({ siteId: new mongoose.Types.ObjectId(userId.toString()) }).distinct("user");
            scopeFilter.$or = [
                { siteId:  new mongoose.Types.ObjectId(userId.toString()) },
                { guardId: { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.GUARD) {
            scopeFilter.guardId = new mongoose.Types.ObjectId(userId.toString());
        }

        // ── Optional createdByType filter — must stay inside the scope $or ─────
        // If both scope $or and userTypeFilter are present, wrap in $and so
        // createdByType doesn't bypass the scope restriction.
        if (userTypeFilter) {
            const typeCondition = { createdByType: Number(userTypeFilter) };
            if (scopeFilter.$or) {
                // Combine: (scope $or) AND (createdByType = X)
                scopeFilter.$and = [
                    { $or: scopeFilter.$or },
                    typeCondition,
                ];
                delete scopeFilter.$or;
            } else {
                scopeFilter.createdByType = Number(userTypeFilter);
            }
        }

        // ── Optional title search ─────────────────────────────────────────────
        if (search) {
            scopeFilter.title = { $regex: search, $options: "i" };
        }

        // ── Query ─────────────────────────────────────────────────────────────
        const [feedbacks, total] = await Promise.all([
            Feedback.find(scopeFilter)
                .populate({ path: "siteId",    select: "name companyName" })
                .populate({ path: "companyId", select: "name companyName" })
                .populate({ path: "guardId",   select: "name" })
                .populate({ path: "adminId",   select: "name" })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .collation({ locale: "en", strength: 2 })
                .lean(),
            Feedback.countDocuments(scopeFilter),
        ]);

        // Extract names from populated fields
        const formattedFeedbacks = feedbacks.map((feedback: any) => ({
            ...feedback,
            siteName:    (feedback.siteId    as any)?.name || (feedback.siteId    as any)?.companyName || null,
            companyName: (feedback.companyId as any)?.name || (feedback.companyId as any)?.companyName || null,
            guardName:   (feedback.guardId   as any)?.name || null,
            adminName:   (feedback.adminId   as any)?.name || null,
        }));

        const meta = {
            total,
            page:  page  || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, formattedFeedbacks, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteFeedback = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { feedbackId } = req.query;
        if (!isEmpty(feedbackId) && !mongoose.Types.ObjectId.isValid(feedbackId as string)) {
            return await prepareErrorResponse(
                req,
                res,
                "feedback.feedbackId_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        }
        const existingFeedback = await Feedback.findOne({
            _id: feedbackId,
            createdBy: loginUserId,
            createdByType: userType,
            isDeleted: 0,
        });
        if (!existingFeedback) {
            return await prepareErrorResponse(req, res, "feedback.feedback_not_found", StatusCodes.NOT_FOUND);
        }
        existingFeedback.isDeleted = 1;
        await existingFeedback.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "feedback.feedback_deleted");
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
    createAndUpdateFeedback,
    getFeedbacks,
    deleteFeedback
};
