import { Request, Response } from "express";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import mongoose from "mongoose";
import { UserPayload } from "../../utils/interface/user";
import { UserType, FeedbackTopic } from "../../utils/enum";
import { Feedback } from "../../models/feedback.model";
import { User } from "../../models/userModel"
// CREATE FEEDBACK
export const createFeedback = async (req: Request, res: Response) => {
    try {
        const { _id: loginUserId, userType } = req.user as UserPayload;
        const { rating, topic, description } = req.body;

        const newFeedback = new Feedback({
            rating,
            topic,
            description: description?.trim() || "",
            createdBy: loginUserId,
            createdByType: userType,
        });

        await newFeedback.save();

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "feedback.feedback_added"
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

// GET ALL FEEDBACKS (Admin/SubAdmin only — paginated + searchable)
export const getFeedbacks = async (req: Request, res: Response) => {
    try {
        const { userType: loginUserType } = req.user as UserPayload;

        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();

        // const userType = Number(req.query.userType);

        // optional filters
        const ratingFilter = req.query.rating as string;
        const topicFilter = req.query.topic as string;

        const scopeFilter: any = { isDeleted: 0 };

        // Admin/SubAdmin -> All records
        const userTypes: any = (req.query.userType as string)
            ?.split(",")
            .map(type => Number(type))
            .filter(type => !isNaN(type));

        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(loginUserType)) {
            if (userTypes?.length) {
                scopeFilter.createdByType = {
                    $in: userTypes,
                };
            }
        } else {
            scopeFilter.createdByType = loginUserType;
        }

        // Optional filter by userType (Only Admin/SubAdmin)
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(loginUserType)) {
            if (userTypes?.length) {
                scopeFilter.createdByType = { $in: userTypes };
            }
        } else {
            scopeFilter.createdByType = loginUserType;
        }

        if (ratingFilter && !isNaN(Number(ratingFilter))) {
            scopeFilter.rating = Number(ratingFilter);
        }

        if (topicFilter && !isNaN(Number(topicFilter))) {
            scopeFilter.topic = Number(topicFilter);
        }

        if (search) {
            scopeFilter.$or = [
                { description: { $regex: search, $options: "i" } },
            ];
        }
        console.log("scopeFilter ----> ", scopeFilter);


        const [feedbacks, total] = await Promise.all([
            Feedback.find(scopeFilter)
                .populate({
                    path: "createdBy",
                    select: "name userType",
                })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .lean(),

            Feedback.countDocuments(scopeFilter),
        ]);

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(
            StatusCodes.OK,
            req,
            res,
            feedbacks,
            meta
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
    createFeedback,
    getFeedbacks,
};
