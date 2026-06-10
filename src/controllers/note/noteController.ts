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
import { Note } from "../../models/noteModel";
import { isEmpty } from "lodash";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { normalizeJoinDateToStoredInstant } from "../../utils/helper/attendanceDateHelper";

// CREATE NOTE
export const createAndUpdateNote = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { noteId, title, description, date } = req.body;

        let normalizedDate = date;
        if (date !== undefined && date !== null && date !== "") {
            const companyIdFromUser = await getCompanyId(req);
            const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());
            normalizedDate = normalizeJoinDateToStoredInstant(date, attendanceTz);
        }

        if (noteId) {
            const existingNote = await Note.findOne({
                _id: noteId,
                userId: loginUserId,
                isDeleted: 0,
            });
            if (!existingNote) {
                return await prepareErrorResponse(req, res, "note.note_not_found", StatusCodes.NOT_FOUND);
            }
            existingNote.title = title;
            existingNote.description = description;
            if (date !== undefined && date !== null && date !== "") {
                existingNote.date = normalizedDate;
            }
            await existingNote.save();
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_updated");
        } else {
            const newNote = new Note({
                userId: loginUserId,
                title,
                description,
                date: normalizedDate,
            });
            await newNote.save();
            return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "note.note_added");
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

// GET All NOTES
export const getNotes = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;
        const { userType, _id: loginUserId } = req.user as UserPayload;

        const query: any = {
            isDeleted: 0,
            userId: loginUserId,
        };

        if (search) {
            query.title = { $regex: search, $options: "i" };
        }

        const projection = "title description date";

        const [notes, total] = await Promise.all([
            Note.find(query)
                .select(projection)
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .collation({ locale: "en", strength: 2 }),
            Note.countDocuments(query),
        ]);

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, notes, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteNote = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { noteId } = req.query;
        if (!isEmpty(noteId) && !mongoose.Types.ObjectId.isValid(noteId as string)) {
            return await prepareErrorResponse(
                req,
                res,
                "note.noteId_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        }
        const existingNote = await Note.findOne({
            _id: noteId,
            userId: loginUserId,
            isDeleted: 0,
        });
        if (!existingNote) {
            return await prepareErrorResponse(req, res, "note.note_not_found", StatusCodes.NOT_FOUND);
        }
        existingNote.isDeleted = 1;
        await existingNote.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_deleted");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// GET COMPANY WISE NOTES (OF ALL GUARDS)
export const companyGetNotes = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;
        const guardIdParam = req.query.guardId as string;

        const companyId = await getCompanyId(req);

        // Find all active (not deleted) guards under this company
        const guards = await User.find({
            userType: UserType.GUARD,
            companyId,
            isDeleted: 0,
        }).select("_id");

        const guardIds = guards.map((g) => g._id);

        const query: any = {
            isDeleted: 0,
            userId: { $in: guardIds },
        };

        if (guardIdParam && mongoose.Types.ObjectId.isValid(guardIdParam)) {
            query.userId = new mongoose.Types.ObjectId(guardIdParam);
        }

        if (search) {
            query.title = { $regex: search, $options: "i" };
        }

        const [notes, total] = await Promise.all([
            Note.find(query)
                .populate({
                    path: "userId",
                    select: "name email profileImage mobile",
                })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 }),
            Note.countDocuments(query),
        ]);

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, notes, meta);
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
    createAndUpdateNote,
    getNotes,
    deleteNote,
    companyGetNotes,
};
