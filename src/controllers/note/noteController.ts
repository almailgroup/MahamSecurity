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
import {
    getSiteSupervisorAssignedSiteIds,
    getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
        } = req.body;

        // Normalize: frontend may send fileUrl instead of path
        const normalizedDocs = Array.isArray(noteDocument)
            ? noteDocument.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
                thumbnail: doc.thumbnail ? String(doc.thumbnail) : "",
            }))
            : [];

        // ── Resolve IDs based on userType ────────────────────────────────────
        let guardId = null;
        let siteManagementId: mongoose.Types.ObjectId | string | null = null;
        // Only set when Site Supervisor creates the note (their own id).
        let siteSupervisorId: mongoose.Types.ObjectId | string | null = null;
        let companyId: any = null;
        let adminId = null;

        if (userType === UserType.GUARD) {
            const guardData = await Guard.findOne({
                user: new mongoose.Types.ObjectId(loginUserId),
            }).select("_id siteManagementId companyId user");
            if (!guardData) {
                return await prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
            }
            guardId = guardData.user;
            siteManagementId = guardData.siteManagementId
                ? new mongoose.Types.ObjectId(String(guardData.siteManagementId))
                : null;
            companyId = guardData.companyId;
        } else if (userType === UserType.SITE_MANAGEMENT) {
            const siteUser: any = await User.findById(loginUserId).select("_id companyId");
            if (!siteUser) {
                return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND);
            }
            siteManagementId = loginUserId;
            companyId = siteUser.companyId;
        } else if (userType === UserType.SITE_SUPERVISOR) {
            const siteUser: any = await User.findById(loginUserId).select("_id companyId");
            if (!siteUser) {
                return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND);
            }
            companyId = siteUser.companyId;
            const bodySiteId = (req.body.siteManagementId || req.body.siteId) as string | undefined;
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(loginUserId, companyId);
            if (bodySiteId && mongoose.Types.ObjectId.isValid(bodySiteId)) {
                const allowed = assignedSiteIds.some((id) => String(id) === String(bodySiteId));
                if (!allowed) {
                    return await prepareErrorResponse(
                        req,
                        res,
                        "auth.unauthorized_access",
                        StatusCodes.FORBIDDEN
                    );
                }
                siteManagementId = bodySiteId;
            } else {
                siteManagementId = assignedSiteIds[0] ?? null;
            }
            siteSupervisorId = loginUserId;
        } else if (
            userType === UserType.COMPANY ||
            userType === UserType.COMPANY_ROLE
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
                createdBy: new mongoose.Types.ObjectId(loginUserId.toString()),
                isDeleted: 0,
            };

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
            siteManagementId: siteManagementId || null,
            siteSupervisorId: siteSupervisorId || null,
            companyId,
            adminId,
            title,
            description,
            date: normalizedDate || new Date(),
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
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string)?.trim();
        const userTypeFilter = req.query.userType as string;
        const siteIdParam = req.query.siteId as string;

        // ── Scope filter ──────────────────────────────────────────────────────
        const scopeFilter: any = { isDeleted: 0 };
        let siteSupervisorAssignedSiteIds: mongoose.Types.ObjectId[] = [];

        if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(loginUserType)) {
            scopeFilter.createdByType = {
                $in: [UserType.COMPANY, UserType.COMPANY_ROLE],
            };
            scopeFilter.companyId = new mongoose.Types.ObjectId(companyId.toString());
        } else if (loginUserType === UserType.SITE_MANAGEMENT) {
            scopeFilter.companyId = new mongoose.Types.ObjectId(companyId.toString());
            scopeFilter.siteManagementId = new mongoose.Types.ObjectId(userId.toString());
        } else if (loginUserType === UserType.SITE_SUPERVISOR) {
            // SS default: only their own notes.
            siteSupervisorAssignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            scopeFilter.$or = [
                { siteSupervisorId: new mongoose.Types.ObjectId(userId.toString()) },
                { createdBy: new mongoose.Types.ObjectId(userId.toString()) },
            ];
        } else if (loginUserType === UserType.GUARD) {
            scopeFilter.guardId = new mongoose.Types.ObjectId(userId.toString());
        }

        if (userTypeFilter) {
            const type = Number(userTypeFilter);
            if (type === UserType.COMPANY || type === UserType.COMPANY_ROLE) {
                scopeFilter.createdByType = {
                    $in: [UserType.COMPANY, UserType.COMPANY_ROLE],
                };
            }
            else {
                scopeFilter.createdByType = type;
            }

            // Site Management viewing Site Supervisor notes for this site:
            // include notes tagged to this site OR created by supervisors assigned here
            // (multi-site SS notes may be tagged to another/first assigned site).
            if (
                loginUserType === UserType.SITE_MANAGEMENT &&
                type === UserType.SITE_SUPERVISOR
            ) {
                const siteOid = new mongoose.Types.ObjectId(userId.toString());
                const supervisorIds = await getSiteSupervisorUserIdsForSite(
                    siteOid,
                    companyId
                );
                delete scopeFilter.siteManagementId;
                scopeFilter.createdByType = UserType.SITE_SUPERVISOR;
                scopeFilter.$or = [
                    { siteManagementId: siteOid },
                    ...(supervisorIds.length > 0
                        ? [{ siteSupervisorId: { $in: supervisorIds } }]
                        : []),
                ];
            }

            // Site Supervisor:
            // - own notes only when listing supervisor notes
            // - employee notes only for assigned site management sites
            if (loginUserType === UserType.SITE_SUPERVISOR) {
                delete scopeFilter.$or;
                if (type === UserType.SITE_SUPERVISOR) {
                    scopeFilter.createdByType = UserType.SITE_SUPERVISOR;
                    scopeFilter.$or = [
                        { siteSupervisorId: new mongoose.Types.ObjectId(userId.toString()) },
                        { createdBy: new mongoose.Types.ObjectId(userId.toString()) },
                    ];
                } else if (type === UserType.GUARD) {
                    scopeFilter.createdByType = UserType.GUARD;
                    if (siteSupervisorAssignedSiteIds.length > 0) {
                        scopeFilter.siteManagementId = { $in: siteSupervisorAssignedSiteIds };
                    } else {
                        // No assigned sites → no employee notes.
                        scopeFilter._id = { $exists: false };
                    }
                } else {
                    // SS must not see company / SM / admin note lists.
                    scopeFilter._id = { $exists: false };
                }
            }
        }

        if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
            // SS may only filter employee notes within their assigned sites.
            if (loginUserType === UserType.SITE_SUPERVISOR) {
                const allowed = siteSupervisorAssignedSiteIds.some(
                    (id) => String(id) === String(siteIdParam)
                );
                if (allowed) {
                    scopeFilter.siteManagementId = new mongoose.Types.ObjectId(siteIdParam);
                } else {
                    scopeFilter._id = { $exists: false };
                }
            } else {
                scopeFilter.siteManagementId = new mongoose.Types.ObjectId(siteIdParam);
            }
        }

        if (search) {
            const safeSearch = escapeRegex(search);
            const searchOr = [
                { title: { $regex: safeSearch, $options: "i" } },
                { description: { $regex: safeSearch, $options: "i" } },
            ];
            if (scopeFilter.$or) {
                scopeFilter.$and = [
                    { $or: scopeFilter.$or },
                    { $or: searchOr },
                ];
                delete scopeFilter.$or;
            } else {
                scopeFilter.$or = searchOr;
            }
        }

        // ── Query ─────────────────────────────────────────────────────────────
        const [notes, total] = await Promise.all([
            Note.find(scopeFilter)
                .populate({ path: "siteManagementId", select: "name companyName" })
                .populate({ path: "companyId", select: "name companyName" })
                .populate({ path: "guardId", select: "name" })
                .populate({ path: "adminId", select: "name" })
                .populate({ path: "createdBy", select: "name companyName userType" })
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .collation({ locale: "en", strength: 2 })
                .lean(),
            Note.countDocuments(scopeFilter),
        ]);

        let docsByNoteId: any = {};
        if (notes.length > 0) {
            // Fetch all documents for these notes in one query
            const noteIds = notes.map((n: any) => n._id);
            const allDocs = await NoteDocumentModel.find({
                note: { $in: noteIds },
                type: UserDocumentType.NOTE,
                isDeleted: 0,
            }).lean();

            // Group by noteId
            docsByNoteId = allDocs.reduce((acc: any, doc: any) => {
                const key = doc.note.toString();
                if (!acc[key]) acc[key] = [];
                acc[key].push(doc);
                return acc;
            }, {});
        }

        const formattedNotes = notes.map((note: any) => ({
            ...note,
            document: docsByNoteId[note._id.toString()] || [],
            siteName:
                (note.siteManagementId as any)?.name ||
                (note.siteManagementId as any)?.companyName ||
                null,
            companyName: (note.createdBy as any)?.name || (note.companyId as any)?.name || (note.companyId as any)?.companyName || null,
            createdByName: (note.createdBy as any)?.name || null,
            guardName: (note.guardId as any)?.name || (note.createdBy as any)?.name || null,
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
        const { _id: loginUserId } = req.user as UserPayload;
        const { noteId } = req.query;
        if (isEmpty(noteId) || !mongoose.Types.ObjectId.isValid(noteId as string)) {
            return await prepareErrorResponse(
                req, res, "note.noteId_invalid", StatusCodes.UNPROCESSABLE_ENTITY
            );
        }

        const filter: any = {
            _id: noteId,
            createdBy: new mongoose.Types.ObjectId(loginUserId.toString()),
            isDeleted: 0,
        };

        const existingNote = await Note.findOneAndUpdate(filter, { isDeleted: 1 });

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

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "note.note_deleted");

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
};
