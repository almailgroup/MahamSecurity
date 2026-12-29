import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import { Purpose, Visitor, VisitorVehicle } from "../../models/visitorModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType, ExportFormat } from "../../utils/enum";
import mongoose, { Types } from "mongoose";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";
import { Attendance } from "../../models/attendanceModel";
import moment from "moment-timezone";
import { Company } from "../../models/companyModel";
import {
  createVisitorDocument,
  createVisitorDocuments,
  isObjectIdString,
  isVisitorDocumentInput,
  removeVisitorDocuments,
} from "../../utils/helper/visitorDocumentHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import {
  getExportT,
  resolveExportLanguage,
  exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";
import {
  generateUniquePassId,
  resolveVisitorVehiclesForCreate,
} from "../../utils/helper/visitorHelper";
import { VisitorScanHistory } from "../../models/visitorScanHistoryModel";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";

/** `visitor.site` is Site Management user id. SS sees visitors for assigned sites only. */
const resolveSiteScopedVisitorMatch = async (
  req: Request,
  userType: number,
  userId: string | Types.ObjectId
): Promise<{ site: Types.ObjectId } | { site: { $in: Types.ObjectId[] } }> => {
  if (userType === UserType.SITE_MANAGEMENT) {
    return { site: new Types.ObjectId(String(userId)) };
  }
  const companyId = await getCompanyId(req);
  const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
  return { site: { $in: assignedSiteIds } };
};

const assertSiteScopedVisitorAccess = async (
  req: Request,
  userType: number,
  userId: string | Types.ObjectId,
  visitorSite: unknown
) => {
  const siteId = String((visitorSite as { _id?: unknown })?._id ?? visitorSite ?? "");
  if (userType === UserType.SITE_MANAGEMENT) {
    if (String(userId) !== siteId) {
      throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    return;
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const companyId = await getCompanyId(req);
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    if (!assignedSiteIds.some((id) => String(id) === siteId)) {
      throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
  }
};

export const createVisitor = async (req: Request, res: Response) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const userId = (req.user as UserPayload)._id;
    const {
      site,
      name,
      mobile,
      email,
      purpose,
      reason,
      notes,
      civilId,
      passportNumber,
      civilIdImages,
      passportImages,
      hasVehicle: hasVehicleInput,
      vehicles,
      checkIn,
    } = req.body;

    // Use the guard's company timezone for start/end of day
    const guardUser = await User.findById(userId).select("companyId").lean().session(session);
    const guardCompanyId = guardUser?.companyId;
    const tz = await getCompanyAttendanceTimezone(String(guardCompanyId));
    const zone = resolveAttendanceZone(tz);
    const nowInZone = moment.tz(moment.utc().valueOf(), zone);
    const startOfDay = nowInZone.clone().startOf("day").toDate();
    const endOfDay = nowInZone.clone().endOf("day").toDate();

    const currentSchedule = await Scheduling.findOne({
      assigneeId: userId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    }).session(session);

    if (!currentSchedule) {
      return throwError("visitor.schedule_not_found", StatusCodes.NOT_FOUND);
    }
    if (String(currentSchedule.siteManagementId) != String(site)) {
      return throwError("visitor.schedule_not_found", StatusCodes.NOT_FOUND);
    }

    const activeAttendance = await Attendance.findOne({
      userId,
      schedulingId: currentSchedule._id,
      checkOut: null,
      isDeleted: 0,
    }).session(session);

    if (!activeAttendance) {
      return throwError("visitor.guard_not_checked_in_to_action", StatusCodes.BAD_REQUEST);
    }

    const checkInDate = checkIn ? new Date(checkIn) : new Date();

    // Validate civilId requirements
    if (civilId && civilId.trim() !== "") {
      if (!Array.isArray(civilIdImages) || civilIdImages.length === 0) {
        return throwError("visitor.civil_id_images_required", StatusCodes.BAD_REQUEST);
      }
      if (civilIdImages.length > 2) {
        return throwError("visitor.civil_id_images_max_two", StatusCodes.BAD_REQUEST);
      }
      // Validate each civilIdImage
      for (const img of civilIdImages) {
        if (!isVisitorDocumentInput(img)) {
          return throwError("visitor.invalid_civil_id_image", StatusCodes.BAD_REQUEST);
        }
      }
    }

    // Validate passportNumber requirements
    if (passportNumber && passportNumber.trim() !== "") {
      if (!Array.isArray(passportImages) || passportImages.length === 0) {
        return throwError("visitor.passport_images_required", StatusCodes.BAD_REQUEST);
      }
      if (passportImages.length > 2) {
        return throwError("visitor.passport_images_max_two", StatusCodes.BAD_REQUEST);
      }
      // Validate each passportImage
      for (const img of passportImages) {
        if (!isVisitorDocumentInput(img)) {
          return throwError("visitor.invalid_passport_image", StatusCodes.BAD_REQUEST);
        }
      }
    }

    const hasVehicle = hasVehicleInput !== undefined ? Boolean(hasVehicleInput) : true;

    // Create document IDs for civilIdImages within transaction
    let civilIdDocumentIds: Types.ObjectId[] = [];
    if (civilId && civilId.trim() !== "" && Array.isArray(civilIdImages)) {
      civilIdDocumentIds = await createVisitorDocuments(userId, civilIdImages, session);
    }

    // Create document IDs for passportImages within transaction
    let passportDocumentIds: Types.ObjectId[] = [];
    if (passportNumber && passportNumber.trim() !== "" && Array.isArray(passportImages)) {
      passportDocumentIds = await createVisitorDocuments(userId, passportImages, session);
    }

    // Resolve vehicles within transaction
    let resolvedVehicles: VisitorVehicle[] = [];
    if (hasVehicle) {
      resolvedVehicles = await resolveVisitorVehiclesForCreate(userId, vehicles, session);
    }

    const passId = await generateUniquePassId();

    // Create visitor within transaction
    await Visitor.create([{
      name,
      mobile,
      checkIn: checkInDate,
      purpose,
      ...(Number(purpose) === Purpose.Other && typeof reason === "string" && reason.trim() !== ""
        ? { reason: reason.trim() }
        : { reason: null }),
      notes,
      guard: userId,
      site,
      civilIdImages: civilIdDocumentIds.map((fileId) => ({ fileId })),
      passportImages: passportDocumentIds.map((fileId) => ({ fileId })),
      hasVehicle,
      vehicles: resolvedVehicles,
      visitorPassId: passId,
      ...(typeof email === "string" && email.trim() !== "" ? { email: email.trim() } : {}),
      ...(typeof civilId === "string" && civilId.trim() !== ""
        ? { civilId: civilId.trim() }
        : {}),
      ...(typeof passportNumber === "string" && passportNumber.trim() !== ""
        ? { passportNumber: passportNumber.trim() }
        : {}),
    }], { session });

    // Commit transaction
    await session.commitTransaction();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.Visitor_created");
  } catch (error: any) {
    // Rollback transaction on any error
    await session.abortTransaction();

    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    // Always end session
    session.endSession();
  }
};

export const getVisitor = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user as UserPayload;
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const match: any = { isDeleted: 0 };
    if ([UserType.GUARD].includes(userType)) {
      // Find all visitor IDs where this guard scanned (in VisitorScanHistory)
      const scannedHistories = await VisitorScanHistory.find({
        scannedBy: new Types.ObjectId(_id),
      }).select("visitor").lean();
      const scannedVisitorIds = scannedHistories.map((h) => h.visitor);

      match.$or = [
        { guard: new Types.ObjectId(_id) },
        { _id: { $in: scannedVisitorIds } },
      ];
    } else if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      Object.assign(match, await resolveSiteScopedVisitorMatch(req, userType, _id));
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      const companyId = await getCompanyId(req);

      if (guardId && Types.ObjectId.isValid(guardId)) {
        // Verify guard belongs to company
        const guardExists = await User.exists({
          _id: guardId,
          companyId,
          userType: UserType.GUARD,
          isDeleted: 0,
        });
        if (guardExists) {
          match.guard = new Types.ObjectId(guardId);
        } else {
          match.guard = ""; // Invalid guard - no results
        }
      } else {
        // Get all guards for this company
        const guardIds = await User.distinct("_id", {
          companyId,
          userType: UserType.GUARD,
          isDeleted: 0,
        });
        match.guard = { $in: guardIds };
      }

      if (siteId && Types.ObjectId.isValid(siteId)) {
        // Verify site belongs to company
        const siteExists = await User.exists({
          _id: siteId,
          companyId,
          userType: { $in: [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR] },
          isDeleted: 0,
        });
        if (siteExists) {
          match.site = new Types.ObjectId(siteId);
        } else {
          match.site = ""; // Invalid site - no results
        }
      }
    } else {
      return throwError("visitor.visitor_data_not_found", StatusCodes.NOT_FOUND);
    }

    if (fromDate && toDate) {
      const queryStartDate = new Date(fromDate as string);
      const queryEndDate = new Date(toDate as string);
      queryStartDate.setHours(0, 0, 0, 0);
      queryEndDate.setHours(23, 59, 59, 999);
      match.checkIn = { $gte: queryStartDate, $lte: queryEndDate };
    }

    if (search) {
      match.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
        { "vehicles.vehicleNo": { $regex: search, $options: "i" } },
        { civilId: { $regex: search, $options: "i" } },
        { passportNumber: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    const pipeline: any[] = [
      { $match: match },
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // Populate site details
      {
        $lookup: {
          from: "users",
          localField: "site",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Pagination and count facet
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $lookup: {
                from: "documents",
                localField: "civilIdImages.fileId",
                foreignField: "_id",
                as: "civilIdImagesData",
              },
            },
            {
              $lookup: {
                from: "documents",
                localField: "passportImages.fileId",
                foreignField: "_id",
                as: "passportImagesData",
              },
            },
            {
              $project: {
                createdAt: 0,
                updatedAt: 0,
                __v: 0,
                isDeleted: 0,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await Visitor.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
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
};

export const updateVisitor = async (req: Request, res: Response) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      visitorId,
      name,
      mobile,
      email,
      checkIn,
      checkOut,
      purpose,
      reason,
      notes,
      civilId,
      passportNumber,
      civilIdImages,
      passportImages,
      hasVehicle,
      vehicles,
    } = req.body;
    const userId = (req.user as UserPayload)._id;
    const companyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));

    const visitor = await Visitor.findOne({ _id: visitorId }).session(session);
    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    if (visitor.checkOut) {
      return throwError("visitor.visitor_already_checked_out", StatusCodes.BAD_REQUEST);
    }

    const zone = resolveAttendanceZone(companyTimezone);
    const nowInZone = moment.tz(moment.utc().valueOf(), zone);
    const startOfDay = nowInZone.clone().startOf("day").toDate();
    const endOfDay = nowInZone.clone().endOf("day").toDate();

    const currentSchedule = await Scheduling.findOne({
      assigneeId: userId,
      siteManagementId: visitor.site,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    }).session(session);

    if (!currentSchedule) {
      return throwError("visitor.schedule_not_found", StatusCodes.NOT_FOUND);
    }

    const activeAttendance = await Attendance.findOne({
      userId,
      schedulingId: currentSchedule._id,
      checkOut: null,
      isDeleted: 0,
    }).session(session);

    if (!activeAttendance) {
      return throwError("visitor.guard_not_checked_in_to_action", StatusCodes.BAD_REQUEST);
    }

    const updatedCheckIn =
      checkIn !== undefined ? moment.tz(checkIn, companyTimezone).utc().toDate() : visitor.checkIn;
    const updatedCheckOut =
      checkOut !== undefined
        ? checkOut
          ? moment.tz(checkOut, companyTimezone).utc().toDate()
          : null
        : visitor.checkOut;

    if (updatedCheckIn && updatedCheckOut && updatedCheckIn > updatedCheckOut) {
      return throwError(
        "visitor.Check-in_must_be_before_or_equal_to_check-out",
        StatusCodes.BAD_REQUEST
      );
    }

    // Update basic fields
    if (name !== undefined) visitor.name = name;
    if (mobile !== undefined) visitor.mobile = mobile;
    if (checkIn !== undefined) visitor.checkIn = updatedCheckIn;
    if (checkOut !== undefined) visitor.checkOut = updatedCheckOut;
    if (purpose !== undefined) visitor.purpose = purpose;
    if (notes !== undefined) visitor.notes = notes;

    const finalPurpose = purpose !== undefined ? Number(purpose) : Number(visitor.purpose);
    if (finalPurpose === Purpose.Other) {
      const finalReason =
        reason !== undefined
          ? typeof reason === "string"
            ? reason.trim()
            : ""
          : String(visitor.reason || "").trim();
      if (!finalReason) {
        return throwError("visitor.reason_required", StatusCodes.BAD_REQUEST);
      }
      if (reason !== undefined) visitor.reason = finalReason;
    } else if (purpose !== undefined || reason !== undefined) {
      visitor.reason = null;
    }
    if (email !== undefined) {
      visitor.email =
        typeof email === "string" && email.trim() !== "" ? email.trim() : undefined;
    }

    // Handle civilId and civilIdImages update
    if (civilId !== undefined) {
      const trimmedCivilId = typeof civilId === "string" && civilId.trim() !== "" ? civilId.trim() : undefined;
      visitor.civilId = trimmedCivilId;

      if (trimmedCivilId) {
        // civilId is set — civilIdImages is REQUIRED
        if (!Array.isArray(civilIdImages) || civilIdImages.length === 0) {
          return throwError("visitor.civil_id_images_required", StatusCodes.BAD_REQUEST);
        }
        if (civilIdImages.length > 2) {
          return throwError("visitor.civil_id_images_max_two", StatusCodes.BAD_REQUEST);
        }

        // STEP 1: Create new civilIdImages FIRST — confirm new docs exist in DB/S3
        const newCivilIdDocs: Types.ObjectId[] = [];
        for (const img of civilIdImages) {
          if (isVisitorDocumentInput(img)) {
            // New upload: create document record (within transaction)
            const docId = await createVisitorDocument(userId, img, session);
            newCivilIdDocs.push(docId);
          } else if (
            typeof img === "string" &&
            isObjectIdString(img) &&
            (visitor.civilIdImages || []).some((doc) => String(doc.fileId) === img)
          ) {
            // One of this visitor's own stored files, sent back by its id: keep it as it is.
            newCivilIdDocs.push(new Types.ObjectId(img));
          } else {
            return throwError("visitor.invalid_civil_id_image", StatusCodes.BAD_REQUEST);
          }
        }

        // STEP 2: Only after new docs are confirmed, remove old ones from S3/Mongo
        // Safety check in removeVisitorDocuments ensures we don't delete S3 objects
        // still referenced by the newly created docs (same fileUrl reuse case)
        // Kept files (sent back by id) must not be removed with the old ones: that deleted the
        // file the visitor still uses.
        const keptCivilIdIds = new Set(newCivilIdDocs.map(String));
        const existingCivilIdDocIds = (visitor.civilIdImages || [])
          .map((doc) => String(doc.fileId))
          .filter((id) => !keptCivilIdIds.has(id));
        await removeVisitorDocuments(userId, existingCivilIdDocIds, session);

        visitor.civilIdImages = newCivilIdDocs.map((fileId) => ({ fileId }));
      } else {
        // civilId is being cleared: no new docs needed, just remove old images
        const existingCivilIdDocIds = (visitor.civilIdImages || []).map((doc) => String(doc.fileId));
        await removeVisitorDocuments(userId, existingCivilIdDocIds, session);
        visitor.civilIdImages = [];
      }
    } else if (Array.isArray(civilIdImages) && civilIdImages.length === 0) {
      // civilId not provided but civilIdImages sent as [] — clear existing images
      const existingCivilIdDocIds = (visitor.civilIdImages || []).map((doc) => String(doc.fileId));
      await removeVisitorDocuments(userId, existingCivilIdDocIds, session);
      visitor.civilIdImages = [];
    }

    // Handle passportNumber and passportImages update
    if (passportNumber !== undefined) {
      const trimmedPassportNumber = typeof passportNumber === "string" && passportNumber.trim() !== "" ? passportNumber.trim() : undefined;
      visitor.passportNumber = trimmedPassportNumber;

      if (trimmedPassportNumber) {
        // passportNumber is set — passportImages is REQUIRED
        if (!Array.isArray(passportImages) || passportImages.length === 0) {
          return throwError("visitor.passport_images_required", StatusCodes.BAD_REQUEST);
        }
        if (passportImages.length > 2) {
          return throwError("visitor.passport_images_max_two", StatusCodes.BAD_REQUEST);
        }

        // STEP 1: Create new passportImages FIRST — confirm new docs exist in DB/S3
        const newPassportDocs: Types.ObjectId[] = [];
        for (const img of passportImages) {
          if (isVisitorDocumentInput(img)) {
            // New upload: create document record (within transaction)
            const docId = await createVisitorDocument(userId, img, session);
            newPassportDocs.push(docId);
          } else if (
            typeof img === "string" &&
            isObjectIdString(img) &&
            (visitor.passportImages || []).some((doc) => String(doc.fileId) === img)
          ) {
            // One of this visitor's own stored files, sent back by its id: keep it as it is.
            newPassportDocs.push(new Types.ObjectId(img));
          } else {
            return throwError("visitor.invalid_passport_image", StatusCodes.BAD_REQUEST);
          }
        }

        // STEP 2: Only after new docs are confirmed, remove old ones from S3/Mongo
        // Safety check in removeVisitorDocuments ensures we don't delete S3 objects
        // still referenced by the newly created docs (same fileUrl reuse case)
        // Kept files (sent back by id) must not be removed with the old ones: that deleted the
        // file the visitor still uses.
        const keptPassportIds = new Set(newPassportDocs.map(String));
        const existingPassportDocIds = (visitor.passportImages || [])
          .map((doc) => String(doc.fileId))
          .filter((id) => !keptPassportIds.has(id));
        await removeVisitorDocuments(userId, existingPassportDocIds, session);

        visitor.passportImages = newPassportDocs.map((fileId) => ({ fileId }));
      } else {
        // passportNumber is being cleared: no new docs needed, just remove old images
        const existingPassportDocIds = (visitor.passportImages || []).map((doc) => String(doc.fileId));
        await removeVisitorDocuments(userId, existingPassportDocIds, session);
        visitor.passportImages = [];
      }
    } else if (Array.isArray(passportImages) && passportImages.length === 0) {
      // passportNumber not provided but passportImages sent as [] — clear existing images
      const existingPassportDocIds = (visitor.passportImages || []).map((doc) => String(doc.fileId));
      await removeVisitorDocuments(userId, existingPassportDocIds, session);
      visitor.passportImages = [];
    }

    // vehicles + hasVehicle: false together is a conflict — false wins, skip vehicle processing
    if (hasVehicle === false && vehicles !== undefined) {
      // hasVehicle: false takes priority — just clear everything, ignore vehicles array
      const existingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
      await removeVisitorDocuments(userId, existingVehicleDocIds, session);
      visitor.vehicles = [];
      visitor.hasVehicle = false;
    } else {
      // vehicles is in body → must be non-empty, full replace (create new, then delete old)
      if (vehicles !== undefined) {
        if (!Array.isArray(vehicles) || vehicles.length === 0) {
          return throwError("validation.vehicle_no_required", StatusCodes.BAD_REQUEST);
        }

        // STEP 1: Create new vehicles (and their images) FIRST — within the same transaction
        // resolveVisitorVehiclesForCreate handles uploading vehicle images to S3/Mongo
        const newVehicles = await resolveVisitorVehiclesForCreate(userId, vehicles, session);

        // STEP 2: Only after new vehicle docs are confirmed, remove old vehicle images
        // Safety check in removeVisitorDocuments skips S3 delete if a key is still referenced
        const existingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
        await removeVisitorDocuments(userId, existingVehicleDocIds, session);

        visitor.vehicles = newVehicles;
        // auto-set hasVehicle true when vehicles are provided
        visitor.hasVehicle = true;
      }

      // hasVehicle is independent — if false, wipe all vehicles
      if (hasVehicle !== undefined) {
        visitor.hasVehicle = hasVehicle;
        if (hasVehicle === false) {
          const remainingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
          await removeVisitorDocuments(userId, remainingVehicleDocIds, session);
          visitor.vehicles = [];
        }
      }
    }

    // A visitor always keeps a civil ID or a passport number.
    if (!visitor.civilId && !visitor.passportNumber) {
      return throwError("validation.civil_id_or_passport_required", StatusCodes.BAD_REQUEST);
    }

    // Save visitor within transaction
    await visitor.save({ session });

    // Commit transaction
    await session.commitTransaction();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_updated", {
      visitor,
    });
  } catch (error: any) {
    // Rollback transaction on error
    await session.abortTransaction();

    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    // End session
    session.endSession();
  }
};

export const deleteVisitor = async (req: Request, res: Response) => {
  try {
    const rawId = req.params.id;
    const visitorId = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!visitorId || !mongoose.Types.ObjectId.isValid(visitorId)) {
      return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const visitor = await Visitor.findOne({ _id: visitorId }).populate("guard", "companyId");
    const userType = (req.user as UserPayload).userType;
    const userId = (req.user as UserPayload)._id;
    const companyId: any = await getCompanyId(req);
    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    if (visitor.isDeleted === 1) {
      return throwError("visitor.visitor_already_deleted", StatusCodes.BAD_REQUEST);
    }
    if ([UserType.GUARD].includes(userType)) {
      if (String(userId) != String((visitor.guard as any)._id)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      await assertSiteScopedVisitorAccess(req, userType, userId, visitor.site);
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      if (String(companyId) != String((visitor.guard as any).companyId)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    visitor.isDeleted = 1;
    await visitor.save();
    return prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_deleted");
  } catch (error: any) {
    const message = error?.message || "error.internal_server_error";
    const statusCode = error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;

    return prepareErrorResponse(req, res, message, statusCode);
  }
};

export const getVisitorDetails = async (req: Request, res: Response) => {
  try {
    const { id: _id } = req.params;
    const userType = (req.user as UserPayload).userType;
    const userId = (req.user as UserPayload)._id;
    const companyId: any = await getCompanyId(req);
    if (!mongoose.Types.ObjectId.isValid(_id as string)) {
      return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    const visitor = await Visitor.findOne({ _id: _id, isDeleted: 0 })
      .populate({
        path: "guard",
        select: "name email mobile profileImage companyId",
      })
      .populate({
        path: "site",
        select: "name email mobile profileImage",
      })
      .populate({
        path: "civilIdImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "passportImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    if ([UserType.GUARD].includes(userType)) {
      if (String(userId) != String((visitor.guard as any)._id)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      await assertSiteScopedVisitorAccess(req, userType, userId, visitor.site);
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      if (String(companyId) != String((visitor.guard as any).companyId)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const visitorDetails = visitor.toObject();
    if (!visitorDetails.hasVehicle) {
      visitorDetails.vehicles = [];
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_details", {
      visitor: visitorDetails,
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

export const scanVisitorQR = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { visitorId, location } = req.body;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorId)
      ? { _id: visitorId, isDeleted: 0 }
      : { visitorPassId: visitorId, isDeleted: 0 };

    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "civilIdImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "passportImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const userPayload = req.user as UserPayload;
    if (userPayload.userType === UserType.GUARD) {
      const currentDate = new Date();

      // 1) Guard must be scheduled at the same site as the visitor
      const activeSchedule = await Scheduling.findOne({
        assigneeId: userId,
        siteManagementId: visitor.site,
        fromDate: { $lte: currentDate },
        toDate: { $gte: currentDate },
        isDeleted: 0,
        isCancel: 1,
      });

      if (!activeSchedule) {
        return throwError("visitor.not_authorized_to_scan", StatusCodes.BAD_REQUEST);
      }

      // 2) Guard must be checked in on that site schedule
      const activeAttendance = await Attendance.findOne({
        userId,
        schedulingId: activeSchedule._id,
        checkOut: null,
        isDeleted: 0,
      });

      if (!activeAttendance) {
        return throwError("visitor.guard_not_checked_in", StatusCodes.BAD_REQUEST);
      }
    }

    if (visitor.checkOut) {
      return throwError("visitor.visitor_already_checked_out", StatusCodes.BAD_REQUEST);
    }

    const scanHistory = await VisitorScanHistory.create({
      visitor: visitor._id,
      scannedBy: userId,
      location,
    });

    const movementHistory = await VisitorScanHistory.find({ visitor: visitor._id })
      .populate({
        path: "scannedBy",
        select: "name userType",
      })
      .sort({ createdAt: -1 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_scan_recorded",
      {
        scanHistory,
        visitor,
        movementHistory,
      }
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

export const getVisitorScanHistory = async (req: Request, res: Response) => {
  try {
    const { id: visitorId } = req.params;
    const visitorIdString = visitorId as string;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorIdString)
      ? { _id: visitorIdString, isDeleted: 0 }
      : { visitorPassId: visitorIdString, isDeleted: 0 };

    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "guard",
        select: "name email mobile profileImage companyId",
      })
      .populate({
        path: "site",
        select: "name email mobile profileImage companyId",
      })
      .populate({
        path: "civilIdImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "passportImages.fileId",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    // Only the visitor's own company may read it (it holds civil ID and passport pictures);
    // site management and site supervisors only for their own sites, as getVisitorDetails.
    const { userType, _id: userId } = req.user as UserPayload;
    const callerCompanyId = String(await getCompanyId(req));
    const visitorCompanyId = String(
      (visitor.guard as any)?.companyId ?? (visitor.site as any)?.companyId ?? ""
    );
    if (!visitorCompanyId || visitorCompanyId !== callerCompanyId) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      await assertSiteScopedVisitorAccess(req, userType, userId, visitor.site);
    }

    const movementHistory = await VisitorScanHistory.find({ visitor: visitor._id })
      .populate({
        path: "scannedBy",
        select: "name userType",
      })
      .sort({ createdAt: -1 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_history_fetched",
      {
        visitor,
        movementHistory,
      }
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

export const getPublicVisitorPass = async (req: Request, res: Response) => {
  try {
    const { id: visitorId } = req.params;
    const visitorIdString = visitorId as string;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorIdString)
      ? { _id: visitorIdString, isDeleted: 0 }
      : { visitorPassId: visitorIdString, isDeleted: 0 };

    // Anyone with the link can open this, so it carries no phone numbers or emails: not the
    // visitor's and not the site's. The pass pages only show the name, site, times and vehicles.
    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "site",
        select: "name profileImage companyId",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      })
      .select("name checkIn checkOut visitorPassId purpose reason hasVehicle vehicles site notes");

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const pass: any = visitor.toJSON();
    const companyId = pass.site?.companyId;
    if (pass.site) delete pass.site.companyId;

    // The company's time zone, so the pass shows the visit times as the company sees them.
    // Left out when the company has none set; the pages then use Kuwait time.
    if (companyId && Types.ObjectId.isValid(String(companyId))) {
      const company = await Company.findOne({ company: new Types.ObjectId(String(companyId)), isDeleted: 0 })
        .select("attendanceTimezone")
        .lean();
      const zone = String(company?.attendanceTimezone ?? "").trim();
      if (zone && moment.tz.zone(zone)) pass.timezone = zone;
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_history_fetched",
      {
        visitor: pass,
      }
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

/** Localize Western digits in any string to the script matching the current UI language. */
const localizeDigitString = (str: string, lng: string): string => localizeExportDigits(str, lng);

const formatLocalizedDateTime = (
  dateInput: any,
  timezone: string,
  lng: string
): string => {
  if (!dateInput) return "-";
  try {
    const momentDate = moment(dateInput).tz(timezone);
    if (!momentDate.isValid()) return "-";

    let formatted = momentDate.clone().locale(lng || "en").format("DD-MM-YYYY, hh:mm A");

    if (lng === "ar" || lng === "ur") {
      formatted = formatted.replace(/\bAM\b/g, "ص").replace(/\bPM\b/g, "م");
    }

    return localizeExportDigits(formatted, lng);
  } catch (err) {
    console.error("formatLocalizedDateTime error:", err);
    return "-";
  }
};

export const exportVisitors = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user as UserPayload;
    const companyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));
    const search = (req.query.search as string)?.trim();
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const exportTypeNum = Number(req.query.exportType || ExportFormat.EXCEL);

    const match: any = { isDeleted: 0 };

    if ([UserType.GUARD].includes(userType)) {
      const scannedHistories = await VisitorScanHistory.find({
        scannedBy: new Types.ObjectId(_id),
      }).select("visitor").lean();
      const scannedVisitorIds = scannedHistories.map((h) => h.visitor);
      match.$or = [
        { guard: new Types.ObjectId(_id) },
        { _id: { $in: scannedVisitorIds } },
      ];
    } else if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)) {
      Object.assign(match, await resolveSiteScopedVisitorMatch(req, userType, _id));
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      if (guardId && Types.ObjectId.isValid(guardId)) {
        const guardExists = await User.exists({ _id: guardId, companyId, userType: UserType.GUARD, isDeleted: 0 });
        match.guard = guardExists ? new Types.ObjectId(guardId) : "";
      } else {
        const guardIds = await User.distinct("_id", { companyId, userType: UserType.GUARD, isDeleted: 0 });
        match.guard = { $in: guardIds };
      }
      if (siteId && Types.ObjectId.isValid(siteId)) {
        const siteExists = await User.exists({
          _id: siteId,
          companyId,
          userType: { $in: [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR] },
          isDeleted: 0,
        });
        match.site = siteExists ? new Types.ObjectId(siteId) : "";
      }
    } else {
      return throwError("visitor.visitor_data_not_found", StatusCodes.NOT_FOUND);
    }

    if (fromDate && toDate) {
      const queryStartDate = new Date(fromDate);
      const queryEndDate = new Date(toDate);
      queryStartDate.setHours(0, 0, 0, 0);
      queryEndDate.setHours(23, 59, 59, 999);
      match.checkIn = { $gte: queryStartDate, $lte: queryEndDate };
    }

    if (search) {
      match.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
        { "vehicles.vehicleNo": { $regex: search, $options: "i" } },
        { civilId: { $regex: search, $options: "i" } },
        { passportNumber: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    const visitors = await Visitor.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1 } }],
          as: "guardData",
        },
      },
      { $unwind: { path: "$guardData", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "site",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1 } }],
          as: "siteData",
        },
      },
      { $unwind: { path: "$siteData", preserveNullAndEmptyArrays: true } },
    ]);

    if (!visitors || visitors.length === 0) {
      return throwError("visitor.no_visitors_found_to_export", StatusCodes.BAD_REQUEST);
    }

    const lng = resolveExportLanguage(req);
    const t = getExportT(req, lng);

    const purposeMap: Record<number, string> = {
      1: t("visitor.purpose_visitor") || "Visitor",
      2: t("visitor.purpose_meeting") || "Meeting",
      3: t("visitor.purpose_delivery") || "Delivery",
      4: t("visitor.purpose_interview") || "Interview",
      5: t("visitor.purpose_maintenance") || "Maintenance",
      6: t("visitor.purpose_other") || "Other",
    };

    const allTimeStr = t("visitor.all_time") || "All Time";
    const fromStr = t("visitor.date_from") || "from";
    const tillStr = t("visitor.date_till") || "till";
    const formattedDateRange =
      fromDate && toDate
        ? `${fromStr} ${fromDate} ${tillStr} ${toDate}`
        : allTimeStr;
    const generatedAtStr = localizeDigitString(
      moment().tz(companyTimezone).locale(lng).format("YYYY-MM-DD HH:mm"),
      lng
    );
    const company = await User.findById(companyId).lean();
    const companyName = company?.name || "Company System";

    if (exportTypeNum === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(t("visitor.visitor_report") || "Visitor Report");

      sheet.addRow([]); // Row 1 empty

      const companyRow = sheet.addRow([]);
      companyRow.getCell(3).value = companyName;
      companyRow.getCell(3).font = { bold: true, size: 12 };
      companyRow.getCell(3).alignment = { wrapText: false };

      const subtitleRow = sheet.addRow([]);
      const visitorReportStr = t("visitor.visitor_report") || "Visitor Report";
      const reportGeneratedOnStr = t("visitor.report_generated_on") || "Report Generated on";
      subtitleRow.getCell(3).value = `${visitorReportStr} ${formattedDateRange} - ${reportGeneratedOnStr} ${generatedAtStr}`;
      subtitleRow.getCell(3).font = { size: 10 };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      const totalVisitorsStr = t("visitor.total_visitors") || "Total Visitors";
      subtitleRow.getCell(9).value = `${totalVisitorsStr}: ${visitors.length}`;
      subtitleRow.getCell(9).font = { bold: true, size: 10 };
      subtitleRow.getCell(9).alignment = { horizontal: "right" };

      sheet.addRow([]); // Row 4 empty
      sheet.addRow([]); // Row 5 empty

      const headers = [
        t("visitor.pass_id") || "Pass ID",
        t("visitor.visitor_name") || "Visitor Name",
        t("visitor.mobile") || "Mobile",
        t("visitor.email") || "Email",
        t("visitor.purpose") || "Purpose",
        t("visitor.employee_guard") || "Employee",
        (t("visitor.site") && t("visitor.site") !== "Site Name" && t("visitor.site") !== "اسم الموقع" && t("visitor.site") !== "साइट का नाम" && t("visitor.site") !== "سائٹ کا نام"
          ? t("visitor.site")
          : (lng === "ar" ? "إدارة الموقع" : lng === "hi" ? "साइट प्रबंधन" : lng === "ur" ? "سائٹ مینجمنٹ" : "Site Management")),
        t("visitor.check_in") || "Check In",
        t("visitor.check_out") || "Check Out",
        t("visitor.civil_id") || "Civil ID",
        t("visitor.passport_number") || "Passport Number",
        t("visitor.vehicle_nos") || "Vehicle Nos",
      ];

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
      headerRow.eachCell((cell: any) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });

      sheet.getColumn(1).width = 22;  // Pass ID
      sheet.getColumn(2).width = 20;  // Visitor Name
      sheet.getColumn(3).width = 15;  // Mobile
      sheet.getColumn(4).width = 22;  // Email
      sheet.getColumn(5).width = 13;  // Purpose
      sheet.getColumn(6).width = 18;  // Guard
      sheet.getColumn(7).width = 18;  // Site
      sheet.getColumn(8).width = 18;  // Check In
      sheet.getColumn(9).width = 18;  // Check Out
      sheet.getColumn(10).width = 16; // Civil ID
      sheet.getColumn(11).width = 16; // Passport Number
      sheet.getColumn(12).width = 20; // Vehicle Nos

      sheet.columns.forEach((column: any) => {
        column.alignment = { wrapText: true, vertical: "top" };
      });
      companyRow.getCell(3).alignment = { wrapText: false };
      subtitleRow.getCell(3).alignment = { wrapText: false };

      for (const v of visitors) {
        const checkIn = formatLocalizedDateTime(v.checkIn, companyTimezone, lng);
        const checkOut = formatLocalizedDateTime(v.checkOut, companyTimezone, lng);
        const vehicleNos = v.vehicles?.length
          ? v.vehicles.map((vh: any) => vh.vehicleNo).join(", ")
          : "-";

        sheet.addRow([
          v.visitorPassId || "-",
          v.name || "-",
          v.mobile || "-",
          v.email || "-",
          purposeMap[v.purpose] || "-",
          v.guardData?.name || "-",
          v.siteData?.name || "-",
          checkIn,
          checkOut,
          v.civilId || "-",
          v.passportNumber || "-",
          vehicleNos,
        ]);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="visitor-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    } else {
      // PDF Export
      const transformedVisitors = visitors.map((v: any, idx: number) => ({
        rowNumber: localizeDigitString(String(idx + 1), lng),
        visitorPassId: v.visitorPassId || "-",
        name: v.name || "-",
        mobile: v.mobile || "-",
        email: v.email || "-",
        purpose: purposeMap[v.purpose] || "-",
        guardName: v.guardData?.name || "-",
        siteName: v.siteData?.name || "-",
        checkIn: formatLocalizedDateTime(v.checkIn, companyTimezone, lng),
        checkOut: formatLocalizedDateTime(v.checkOut, companyTimezone, lng),
        civilId: v.civilId || "-",
        passportNumber: v.passportNumber || "-",
        vehicleNos: v.vehicles?.length
          ? v.vehicles.map((vh: any) => vh.vehicleNo).join(", ")
          : "-",
      }));

      const html = await ejs.renderFile(
        require("path").join(__dirname, "../../views/visitorReport.ejs"),
        {
          visitors: transformedVisitors,
          visitorsCount: localizeDigitString(String(visitors.length), lng),
          companyName,
          dateFilter: formattedDateRange,
          generatedAt: generatedAtStr,
          titleText: t("visitor.visitor_report") || "Visitor Report",
          reportText: t("visitor.visitor_report") || "Visitor Report",
          generatedOnText: t("visitor.report_generated_on") || "Generated on",
          totalText: t("visitor.total_visitors") || "Total Visitors",
          noVisitorsText: t("visitor.no_visitors_found") || "No visitors found.",
          headers: {
            passId: t("visitor.pass_id") || "Pass ID",
            name: t("visitor.visitor_name") || "Visitor Name",
            mobile: t("visitor.mobile") || "Mobile",
            email: t("visitor.email") || "Email",
            purpose: t("visitor.purpose") || "Purpose",
            guard: t("visitor.employee_guard") || "Employee",
            site: (t("visitor.site") && t("visitor.site") !== "Site Name" && t("visitor.site") !== "Site" && t("visitor.site") !== "الموقع" && t("visitor.site") !== "اسم الموقع" && t("visitor.site") !== "साइट का नाम" && t("visitor.site") !== "سائٹ کا نام"
              ? t("visitor.site")
              : (lng === "ar" ? "إدارة الموقع" : lng === "hi" ? "साइट प्रबंधन" : lng === "ur" ? "سائٹ مینجمنٹ" : "Site Management")),
            checkIn: t("visitor.check_in") || "Check In",
            checkOut: t("visitor.check_out") || "Check Out",
            civilId: t("visitor.civil_id") || "Civil ID",
            passportNumber: t("visitor.passport_number") || "Passport No.",
            vehicleNos: t("visitor.vehicle_nos") || "Vehicle Nos",
          }
        }
      );

      const browser = await launchPuppeteerBrowser();
      const pdfPage = await browser.newPage();
      await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await pdfPage.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
      });
      await browser.close();

      res.setHeader(
        "Content-Disposition",
        `attachment; filename="visitor-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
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

export default {
  createVisitor,
  getVisitor,
  updateVisitor,
  deleteVisitor,
  getVisitorDetails,
  scanVisitorQR,
  getVisitorScanHistory,
  getPublicVisitorPass,
  exportVisitors,
};
