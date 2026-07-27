import { Request, Response } from "express";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import mongoose, { Types } from "mongoose";
import { UserPayload } from "../../utils/interface/user";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import { Note } from "../../models/noteModel";
import { isEmpty } from "lodash";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { normalizeJoinDateToStoredInstant } from "../../utils/helper/attendanceDateHelper";
import { Guard } from "../../models/guardModel";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as NoteDocumentModel } from "../../models/documentModel";

// ─── CREATE / UPDATE NOTE ─────────────────────────────────────────────────────
export const createAndUpdateNote = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const {
            noteId,
            title,
            description,
            date,
            document: noteDocument,       // frontend sends "document" key (same as complain)
            removeNoteDocument,            // array of Document _ids to remove
        } = req.body;

        // Normalize: frontend may send fileUrl instead of path
        const normalizedDocs = Array.isArray(noteDocument)
            ? noteDocument.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
            }))
            : [];

        // ── Resolve IDs based on userType ────────────────────────────────────
        let guardId = null;
        let siteId = null;
        let companyId: any = null;
        let adminId = null;

        if (userType === UserType.GUARD) {
            const guardData = await Guard.findOne({
                user: new mongoose.Types.ObjectId(loginUserId),
            }).select("_id siteId companyId user");
            if (!guardData) {
                return await prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
            }
            guardId = guardData.user;
            siteId = guardData.siteId;
            companyId = guardData.companyId;
        } else if (userType === UserType.SITES) {
            const siteUser: any = await User.findById(loginUserId).select("_id companyId");
            if (!siteUser) {
                return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND);
            }
            siteId = loginUserId;
            companyId = siteUser.companyId;
        } else if (
            userType === UserType.COMPANY ||
            userType === UserType.SUPERVISOR
        ) {
            const companyUser: any = await User.findById(loginUserId)
                .select("_id companyId");

            if (!companyUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "user.User_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            // Company Owner
            if (userType === UserType.COMPANY) {
                companyId = companyUser._id;
            } else {
                // Company Employee (HR / Supervisor / etc.)
                companyId = companyUser.companyId;
            }

        } else if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
            const adminData = await User.findOne({
                _id: new mongoose.Types.ObjectId(loginUserId),
            }).select("_id");
            if (!adminData) {
                return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND);
            }
            adminId = adminData._id;
        }

        // Normalize date with company timezone
        let normalizedDate = date;
        if (date && companyId) {
            const attendanceTz = await getCompanyAttendanceTimezone(companyId.toString());
            normalizedDate = normalizeJoinDateToStoredInstant(date, attendanceTz);
        }

        // ── UPDATE ────────────────────────────────────────────────────────────
        if (noteId) {
            const filter: any = {
                _id: noteId,
                isDeleted: 0,
            };

            if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
                filter.companyId = new mongoose.Types.ObjectId(companyId.toString());
                filter.createdByType = {
                    $in: [UserType.COMPANY, UserType.SUPERVISOR],
                };
            } else if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
                filter.createdByType = {
                    $in: [UserType.ADMIN, UserType.SUB_ADMIN],
                };
            } else {
                filter.createdBy = new mongoose.Types.ObjectId(loginUserId.toString());
                filter.createdByType = userType;
            }

            const existingNote = await Note.findOne(filter);

            if (!existingNote) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "note.note_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            existingNote.title = title ?? existingNote.title;
            existingNote.description = description ?? existingNote.description;
            if (date) existingNote.date = normalizedDate;

            await existingNote.save();

            // ── Document: same as complain update pattern ─────────────────────
            // If document array sent → check existing by fileUrl/path
            // match → update metadata | no match → create new
            // not in new list → soft-delete (isDeleted: 1)
            if (normalizedDocs.length > 0) {
                const existingDocs = await NoteDocumentModel.find({
                    note: existingNote._id,
                    type: UserDocumentType.NOTE,
                    isDeleted: 0,
                });

                // Soft-delete documents not present in new list
                const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
                const docsToDelete = existingDocs.filter(
                    (doc) => !incomingPaths.includes(doc.fileUrl)
                );
                if (docsToDelete.length > 0) {
                    const deleteIds = docsToDelete.map((d) => d._id.toString());
                    await uploadHelper.removeDocuments(
                        deleteIds,
                        loginUserId.toString(),
                        UserDocumentType.NOTE
                    );
                }

                for (const newDoc of normalizedDocs) {
                    const match = existingDocs.find((doc) => doc.fileUrl === newDoc.path);
                    if (match) {
                        // Update existing document metadata
                        await NoteDocumentModel.findByIdAndUpdate(match._id, {
                            name: newDoc.name,
                            fileUrl: newDoc.path,
                            fileType: newDoc.type,
                            fileSize: newDoc.size,
                            thumbnail: newDoc.thumbnail ?? null,
                        });
                    } else {
                        // Create new document
                        await uploadHelper.createDocuments(
                            [newDoc],
                            new Types.ObjectId(loginUserId.toString()),
                            UserDocumentType.NOTE,
                            undefined,
                            undefined,
                            existingNote._id
                        );
                    }
                }
            } else if (normalizedDocs.length === 0 && Array.isArray(req.body.document)) {
                // Frontend sent empty array → remove all existing documents
                const existingDocs = await NoteDocumentModel.find({
                    note: existingNote._id,
                    type: UserDocumentType.NOTE,
                    isDeleted: 0,
                });
                if (existingDocs.length > 0) {
                    const deleteIds = existingDocs.map((d) => d._id.toString());
                    await uploadHelper.removeDocuments(
                        deleteIds,
                        loginUserId.toString(),
                        UserDocumentType.NOTE
                    );
                }
            }

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_updated");
        }

        // ── CREATE ────────────────────────────────────────────────────────────
        const newNote = new Note({
            guardId,
            siteId,
            companyId,
            adminId,
            title,
            description,
            date: normalizedDate,
            createdBy: loginUserId,
            createdByType: userType,
        });

        await newNote.save();

        // Store documents (images + files both) in Document table — same as complain
        if (normalizedDocs.length > 0) {
            await uploadHelper.createDocuments(
                normalizedDocs,
                new Types.ObjectId(loginUserId.toString()),
                UserDocumentType.NOTE,
                undefined,
                undefined,
                newNote._id
            );
        }

        return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "note.note_added");

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// ─── GET NOTES ────────────────────────────────────────────────────────────────
export const getNotes = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType: loginUserType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const userTypeFilter = req.query.userType as string;
        const siteIdParam = req.query.siteId as string;

        // ── Scope filter ──────────────────────────────────────────────────────
        const scopeFilter: any = { isDeleted: 0 };
        console.log("compnyid", companyId);


        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(loginUserType)) {
            // sees everything
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(loginUserType)) {
            scopeFilter.createdByType = {
                $in: [UserType.COMPANY, UserType.SUPERVISOR],
            };
            scopeFilter.companyId = new mongoose.Types.ObjectId(companyId.toString());
        } else if (loginUserType === UserType.SITES) {
            scopeFilter.$or = [
                { siteId: new mongoose.Types.ObjectId(userId.toString()) },
            ];
        } else if (loginUserType === UserType.GUARD) {
            scopeFilter.guardId = new mongoose.Types.ObjectId(userId.toString());
        }

        if (userTypeFilter) {
            const type = Number(userTypeFilter);
            if (type === UserType.COMPANY) {
                scopeFilter.createdByType = {
                    $in: [UserType.COMPANY, UserType.SUPERVISOR],
                };
            }
            else if (type === UserType.SUPERVISOR) {
                scopeFilter.createdByType = {
                    $in: [UserType.COMPANY, UserType.SUPERVISOR],
                };
            }
            else {
                scopeFilter.createdByType = type;
            }
        }

        if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
            scopeFilter.siteId = new mongoose.Types.ObjectId(siteIdParam);
        }

        if (search) {
            scopeFilter.$or = [
                { title: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        // ── Query ─────────────────────────────────────────────────────────────
        const [notes, total] = await Promise.all([
            Note.find(scopeFilter)
                .populate({ path: "siteId", select: "name companyName" })
                .populate({ path: "companyId", select: "name companyName" })
                .populate({ path: "guardId", select: "name" })
                .populate({ path: "adminId", select: "name" })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .collation({ locale: "en", strength: 2 })
                .lean(),
            Note.countDocuments(scopeFilter),
        ]);

        // Fetch all documents for these notes in one query
        const noteIds = notes.map((n: any) => n._id);
        const allDocs = await NoteDocumentModel.find({
            note: { $in: noteIds },
            type: UserDocumentType.NOTE,
            isDeleted: 0,
        }).lean();
        console.log("allDocs", allDocs);


        // Group by noteId
        const docsByNoteId = allDocs.reduce((acc: any, doc: any) => {
            const key = doc.note.toString();
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});

        const formattedNotes = notes.map((note: any) => ({
            ...note,
            document: docsByNoteId[note._id.toString()] || [],
            siteName: (note.siteId as any)?.name || (note.siteId as any)?.companyName || null,
            companyName: (note.companyId as any)?.name || (note.companyId as any)?.companyName || null,
            guardName: (note.guardId as any)?.name || null,
            adminName: (note.adminId as any)?.name || null,
        }));

        const meta = {
            total,
            page: page || 1,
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

// ─── DELETE NOTE ──────────────────────────────────────────────────────────────
export const deleteNote = async (req: Request, res: Response) => {
    try {
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const { noteId } = req.query;
        const companyId = await getCompanyId(req);

        if (!isEmpty(noteId) && !mongoose.Types.ObjectId.isValid(noteId as string)) {
            return await prepareErrorResponse(
                req, res, "note.noteId_invalid", StatusCodes.UNPROCESSABLE_ENTITY
            );
        }

        const filter: any = {
            _id: noteId,
            isDeleted: 0,
        };

        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            filter.companyId = new mongoose.Types.ObjectId(companyId.toString());
            filter.createdByType = {
                $in: [UserType.COMPANY, UserType.SUPERVISOR],
            };
        } else if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
            filter.createdByType = {
                $in: [UserType.ADMIN, UserType.SUB_ADMIN],
            };
        } else {
            filter.createdBy = new mongoose.Types.ObjectId(loginUserId.toString());
            filter.createdByType = userType;
        }

        const existingNote = await Note.findOne(filter);

        if (!existingNote) {
            return await prepareErrorResponse(
                req,
                res,
                "note.note_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Soft-delete all linked documents first
        const linkedDocs = await NoteDocumentModel.find({
            note: existingNote._id,
            type: UserDocumentType.NOTE,
            isDeleted: 0,
        }).select("_id").lean();

        if (linkedDocs.length > 0) {
            const docIds = linkedDocs.map((d: any) => d._id.toString());
            await uploadHelper.removeDocuments(docIds, loginUserId.toString(), UserDocumentType.NOTE);
        }

        existingNote.isDeleted = 1;
        await existingNote.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_deleted");

    } catch (error: any) {
        return await prepareErrorResponse(
            req, res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// ─── COMPANY GET NOTES (all guards) ──────────────────────────────────────────
export const companyGetNotes = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;
        const guardIdParam = req.query.guardId as string;

        const companyId = await getCompanyId(req);

        const guards = await User.find({
            userType: UserType.GUARD,
            companyId,
            isDeleted: 0,
        }).select("_id");

        const guardIds = guards.map((g) => g._id);

        const query: any = {
            isDeleted: 0,
            guardId: { $in: guardIds },
        };

        if (guardIdParam && mongoose.Types.ObjectId.isValid(guardIdParam)) {
            query.guardId = new mongoose.Types.ObjectId(guardIdParam);
        }

        if (search) {
            query.title = { $regex: search, $options: "i" };
        }

        const [notes, total] = await Promise.all([
            Note.find(query)
                .populate({ path: "guardId", select: "name email profileImage mobile" })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .lean(),
            Note.countDocuments(query),
        ]);

        // Attach documents
        const noteIds = notes.map((n: any) => n._id);
        const allDocs = await NoteDocumentModel.find({
            note: { $in: noteIds },
            type: UserDocumentType.NOTE,
            isDeleted: 0,
        }).lean();

        const docsByNoteId = allDocs.reduce((acc: any, doc: any) => {
            const key = doc.note.toString();
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});

        const formattedNotes = notes.map((note: any) => ({
            ...note,
            document: docsByNoteId[note._id.toString()] || [],
        }));

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, formattedNotes, meta);

    } catch (error: any) {
        return await prepareErrorResponse(
            req, res,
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
