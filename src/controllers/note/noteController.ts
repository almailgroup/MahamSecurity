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
import { Guard } from "../../models/guardModel";

// CREATE NOTE
export const createAndUpdateNote = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { noteId, title, description, date, document } = req.body;

        let guardId = null;
        let siteId = null;
        let companyId = null;
        let adminId = null;

        if (userType === UserType.GUARD) {
            const guardData = await Guard.findOne({ user: new mongoose.Types.ObjectId(loginUserId) }).select("_id siteId companyId user");
            console.log("guardData", guardData);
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

        if (noteId) {
            const existingNote = await Note.findOne({
                _id: noteId,
                createdBy: loginUserId,
                createdByType: userType,
                isDeleted: 0,
            });
            if (!existingNote) { return await prepareErrorResponse(req, res, "note.note_not_found", StatusCodes.NOT_FOUND); }

            existingNote.title = title;
            existingNote.description = description;

            if (date !== undefined && date !== null && date !== "") {
                existingNote.date = normalizedDate;
            }

            if (document !== undefined) {
                existingNote.document = document;
            }
            await existingNote.save();

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_updated");
        } else {
            const newNote = new Note({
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
        const { _id: userId, userType: loginUserType } = req.user as UserPayload;

        const page  = parseInt(req.query.page  as string);
        const limit = parseInt(req.query.limit as string);
        const skip  = page && limit ? (page - 1) * limit : 0;
        const search        = (req.query.search   as string)?.trim();
        const userTypeFilter = req.query.userType as string; // optional filter by createdByType

        // ── Build scope filter based on who is logged in ──────────────────────
        const scopeFilter: any = { isDeleted: 0 };

        if (loginUserType === UserType.ADMIN || loginUserType === UserType.SUB_ADMIN) {
            // Admin/SubAdmin see everything — no extra scope filter
        } else if (loginUserType === UserType.COMPANY) {
            // Company sees: notes where companyId matches OR siteId belongs to this company OR guardId belongs to this company
            const siteIds = await User.find({ companyId: userId, userType: UserType.SITES, isDeleted: 0 }).distinct("_id");
            const guardIds = await Guard.find({ companyId: new mongoose.Types.ObjectId(userId.toString()), }).distinct("user");
            scopeFilter.$or = [
                { companyId: new mongoose.Types.ObjectId(userId.toString()) },
                { siteId:    { $in: siteIds } },
                { guardId:   { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.SUPERVISOR) {
            // Supervisor: same scope as company — get the companyId first
            const companyId = await getCompanyId(req);
            const siteIds  = await User.find({ companyId, userType: UserType.SITES, isDeleted: 0 }).distinct("_id");
            const guardIds = await Guard.find({ companyId: new mongoose.Types.ObjectId(companyId.toString()) }).distinct("user");
            scopeFilter.$or = [
                { companyId: new mongoose.Types.ObjectId(companyId.toString()) },
                { siteId:    { $in: siteIds } },
                { guardId:   { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.SITES) {
            // Site sees: its own notes + guards assigned to this site
            const guardIds = await Guard.find({ siteId: new mongoose.Types.ObjectId(userId.toString()) }).distinct("user");
            scopeFilter.$or = [
                { siteId:  new mongoose.Types.ObjectId(userId.toString()) },
                { guardId: { $in: guardIds } },
            ];
        } else if (loginUserType === UserType.GUARD) {
            // Guard sees only own notes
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
        const [notes, total] = await Promise.all([
            Note.find(scopeFilter)
                .populate({ path: "siteId",    select: "name companyName" })
                .populate({ path: "companyId", select: "name companyName" })
                .populate({ path: "guardId",   select: "name" })
                .populate({ path: "adminId",   select: "name" })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .collation({ locale: "en", strength: 2 })
                .lean(),
            Note.countDocuments(scopeFilter),
        ]);

        // Extract names from populated fields
        const formattedNotes = notes.map((note: any) => ({
            ...note,
            siteName:    (note.siteId    as any)?.name || (note.siteId as any)?.companyName || null,
            companyName: (note.companyId as any)?.name || (note.companyId as any)?.companyName || null,
            guardName:   (note.guardId   as any)?.name || null,
            adminName:   (note.adminId   as any)?.name || null,
        }));

        const meta = {
            total,
            page:  page  || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, formattedNotes, meta);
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
            createdBy: loginUserId,
            createdByType: userType,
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

