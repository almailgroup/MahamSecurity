import { Request, Response } from "express";
import mongoose from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { PeerVerification } from "../../models/peerVerificationModel";
import { User } from "../../models/userModel";
import {
  PeerVerificationStatus,
  UserType,
} from "../../utils/enum";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import {
  assertPeerAssignmentAvailability,
  createPeerVerificationRequest,
  isDuplicateKeyError,
  listCheckedInGuardsAtSite,
  listColleaguesAtSite,
  listEligibleColleagueUsers,
  listPeerVerificationSites,
  canActorClosePeerVerification,
  mapPeerVerificationRow,
  markExpiredPeerVerifications,
  notifyPeerVerificationColleagues,
  peerVerificationPopulate,
  resolvePeerVerificationSiteScope,
  submitPeerVerificationPhoto,
} from "../../utils/helper/peerVerificationHelper";

const companyObjectId = (companyId: string) => new mongoose.Types.ObjectId(companyId);

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const rejectInvalidId = (req: Request, res: Response, id: string) => {
  if (mongoose.Types.ObjectId.isValid(id)) return false;
  prepareErrorResponse(req, res, "validation.invalid_id", StatusCodes.BAD_REQUEST);
  return true;
};

export const createPeerVerification = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const row = await createPeerVerificationRequest({
      guardId: String(req.body.guardId),
      colleagueIds: req.body.colleagueIds || [],
      companyId: String(companyId),
      assignedBy: String(req.user._id),
      deadlineMinutes: req.body.deadlineMinutes ? Number(req.body.deadlineMinutes) : undefined,
      siteScope,
      siteId: String(req.body.siteId),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "peer_verification.assigned_successfully",
      { peerVerificationId: row._id, deadlineAt: row.deadlineAt, status: row.status }
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listPeerVerificationSiteOptions = async (req: Request, res: Response) => {
  try {
    console.log("listPeerVerificationSiteOptions called...!!!");
    
    const companyId = await getCompanyId(req);
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const sites = await listPeerVerificationSites({
      companyId: String(companyId),
      siteScope,
    });
    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.sites_found", sites);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listCheckedInGuards = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const siteId = String(req.query.siteId || "");
    if (!mongoose.Types.ObjectId.isValid(siteId)) {
      return prepareErrorResponse(req, res, "validation.invalid_id", StatusCodes.BAD_REQUEST);
    }
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const guards = await listCheckedInGuardsAtSite({
      companyId: String(companyId),
      siteId,
      siteScope,
    });
    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.guards_found", guards);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listEligibleColleagues = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const guardId = String(req.query.guardId || "");
    const peerVerificationId = String(req.query.peerVerificationId || "");
    if (!mongoose.Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(req, res, "validation.invalid_id", StatusCodes.BAD_REQUEST);
    }
    if (peerVerificationId && !mongoose.Types.ObjectId.isValid(peerVerificationId)) {
      return prepareErrorResponse(req, res, "validation.invalid_id", StatusCodes.BAD_REQUEST);
    }
    const siteId = String(req.query.siteId || "");
    if (siteId && !mongoose.Types.ObjectId.isValid(siteId)) {
      return prepareErrorResponse(req, res, "validation.invalid_id", StatusCodes.BAD_REQUEST);
    }
    const siteScope = await resolvePeerVerificationSiteScope(req);
    let result;
    if (peerVerificationId) {
      const existing = await PeerVerification.findOne({
        _id: peerVerificationId,
        guardId,
        companyId,
        isDeleted: 0,
      }).select("siteId");
      if (!existing?.siteId) {
        return prepareErrorResponse(req, res, "peer_verification.not_found", StatusCodes.NOT_FOUND);
      }
      result = await listColleaguesAtSite({
        guardId,
        companyId: String(companyId),
        siteId: String(existing.siteId),
        siteScope,
      });
    } else {
      result = await listEligibleColleagueUsers({
        guardId,
        companyId: String(companyId),
        siteScope,
        siteId: siteId || undefined,
      });
    }
    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.colleagues_found", result);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listPeerVerifications = async (req: Request, res: Response) => {
  try {
    await markExpiredPeerVerifications();
    const companyId = await getCompanyId(req);
    const page = Math.max(parseInt(String(req.query.page || "1"), 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || "10"), 10) || 10, 1), 100);
    const skip = (page - 1) * limit;
    const search = String(req.query.search || "").trim();
    const siteIdFilter = req.query.siteId ? String(req.query.siteId) : "";
    const hasStatusFilter = req.query.status !== undefined && String(req.query.status).trim() !== "";
    const statusFilter = hasStatusFilter ? Number(req.query.status) : null;
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : "";
    const toDate = req.query.toDate ? String(req.query.toDate) : "";
    const siteScope = await resolvePeerVerificationSiteScope(req);

    const match: Record<string, any> = {
      companyId: companyObjectId(String(companyId)),
      isDeleted: 0,
    };

    if (siteScope) {
      match.siteId = { $in: siteScope };
    } else if (siteIdFilter && mongoose.Types.ObjectId.isValid(siteIdFilter)) {
      match.siteId = companyObjectId(siteIdFilter);
    }

    if (
      statusFilter !== null &&
      [
        PeerVerificationStatus.PENDING,
        PeerVerificationStatus.VERIFIED,
        PeerVerificationStatus.FAILED,
        PeerVerificationStatus.CLOSED,
      ].includes(statusFilter)
    ) {
      match.status = statusFilter;
    }

    if (search) {
      const users = await User.find({
        companyId,
        userType: UserType.GUARD,
        isDeleted: 0,
        name: { $regex: escapeRegex(search), $options: "i" },
      })
        .select("_id")
        .lean();
      const ids = users.map((user) => user._id);
      match.$or = [{ guardId: { $in: ids } }, { colleagueId: { $in: ids } }];
    }

    const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(String(companyId)));
    const todayYmd = moment.tz(zone).format("YYYY-MM-DD");
    const cappedFrom = fromDate && fromDate > todayYmd ? todayYmd : fromDate;
    const cappedTo = toDate && toDate > todayYmd ? todayYmd : toDate;
    if (cappedFrom || cappedTo) {
      match.createdAt = {};
      if (cappedFrom) {
        match.createdAt.$gte = moment.tz(cappedFrom, "YYYY-MM-DD", zone).startOf("day").toDate();
      }
      if (cappedTo) {
        match.createdAt.$lte = moment.tz(cappedTo, "YYYY-MM-DD", zone).endOf("day").toDate();
      }
    }

    const [rows, total] = await Promise.all([
      PeerVerification.find(match)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(peerVerificationPopulate)
        .lean(),
      PeerVerification.countDocuments(match),
    ]);

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      rows.map(mapPeerVerificationRow),
      { total, page, limit }
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getPeerVerification = async (req: Request, res: Response) => {
  try {
    if (rejectInvalidId(req, res, String(req.params.id || ""))) return;
    const companyId = await getCompanyId(req);
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const match: Record<string, any> = {
      _id: req.params.id,
      companyId,
      isDeleted: 0,
    };
    if (siteScope) match.siteId = { $in: siteScope };

    const row = await PeerVerification.findOne(match).populate(peerVerificationPopulate).lean();
    if (!row) {
      return prepareErrorResponse(req, res, "peer_verification.not_found", StatusCodes.NOT_FOUND);
    }
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "peer_verification.found",
      mapPeerVerificationRow(row)
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const closePeerVerification = async (req: Request, res: Response) => {
  try {
    if (rejectInvalidId(req, res, String(req.params.id || ""))) return;
    const companyId = await getCompanyId(req);
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const match: Record<string, any> = {
      _id: req.params.id,
      companyId,
      isDeleted: 0,
      status: { $in: [PeerVerificationStatus.PENDING, PeerVerificationStatus.FAILED] },
    };
    if (siteScope) match.siteId = { $in: siteScope };

    const existing = await PeerVerification.findOne(match).populate("assignedBy", "userType");
    if (!existing) {
      return prepareErrorResponse(req, res, "peer_verification.cannot_close", StatusCodes.BAD_REQUEST);
    }
    const creatorType = Number((existing.assignedBy as { userType?: number } | null)?.userType);
    if (!canActorClosePeerVerification(Number(req.user.userType), creatorType)) {
      return prepareErrorResponse(req, res, "peer_verification.close_not_allowed", StatusCodes.FORBIDDEN);
    }

    existing.status = PeerVerificationStatus.CLOSED;
    existing.reviewedBy = req.user._id as mongoose.Types.ObjectId;
    existing.reviewedAt = new Date();
    existing.reviewNote = req.body.reviewNote ? String(req.body.reviewNote).trim() : null;
    await existing.save();
    const row = existing;
    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.closed", {
      peerVerificationId: row._id,
      status: row.status,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const reassignPeerVerification = async (req: Request, res: Response) => {
  try {
    if (rejectInvalidId(req, res, String(req.params.id || ""))) return;
    const companyId = await getCompanyId(req);
    const siteScope = await resolvePeerVerificationSiteScope(req);
    const match: Record<string, any> = {
      _id: req.params.id,
      companyId,
      isDeleted: 0,
      status: { $in: [PeerVerificationStatus.FAILED, PeerVerificationStatus.PENDING] },
    };
    if (siteScope) match.siteId = { $in: siteScope };

    const existing = await PeerVerification.findOne(match);
    if (!existing) {
      return prepareErrorResponse(req, res, "peer_verification.cannot_reassign", StatusCodes.BAD_REQUEST);
    }

    const colleagueIds = Array.from(
      new Set<string>((req.body.colleagueIds || []).map((id: unknown) => String(id)))
    );
    if (colleagueIds.includes(String(existing.guardId))) {
      return prepareErrorResponse(
        req,
        res,
        "peer_verification.colleague_cannot_be_guard",
        StatusCodes.BAD_REQUEST
      );
    }

    await assertPeerAssignmentAvailability({
      guardId: String(existing.guardId),
      colleagueIds,
      companyId: String(companyId),
      siteId: String(existing.siteId),
    });

    const eligible = await listColleaguesAtSite({
      guardId: String(existing.guardId),
      companyId: String(companyId),
      siteId: String(existing.siteId),
      siteScope,
    });
    const eligibleIds = new Set(eligible.colleagues.map((user) => String(user._id)));
    if (colleagueIds.some((id) => !eligibleIds.has(id))) {
      return prepareErrorResponse(
        req,
        res,
        "peer_verification.invalid_colleagues",
        StatusCodes.BAD_REQUEST
      );
    }

    const deadlineMinutes = req.body.deadlineMinutes ? Number(req.body.deadlineMinutes) : 30;
    const deadlineAt = new Date(Date.now() + deadlineMinutes * 60 * 1000);
    const previous = {
      assignedColleagueIds: existing.assignedColleagueIds.map((id) => id),
      colleagueId: existing.colleagueId,
      photoUrl: existing.photoUrl,
      location: existing.location,
      capturedAt: existing.capturedAt,
      failureReason: existing.failureReason,
      reviewedBy: existing.reviewedBy,
      reviewedAt: existing.reviewedAt,
      reviewNote: existing.reviewNote,
      status: existing.status,
      deadlineAt: existing.deadlineAt,
      assignedBy: existing.assignedBy,
    };
    existing.assignedColleagueIds = colleagueIds.map(
      (id) => new mongoose.Types.ObjectId(id)
    ) as typeof existing.assignedColleagueIds;
    existing.colleagueId = null;
    existing.photoUrl = null;
    existing.location = null;
    existing.capturedAt = null;
    existing.failureReason = null;
    existing.reviewedBy = null;
    existing.reviewedAt = null;
    existing.reviewNote = null;
    existing.status = PeerVerificationStatus.PENDING;
    existing.deadlineAt = deadlineAt;
    existing.assignedBy = req.user._id;
    try {
      await existing.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return prepareErrorResponse(
          req,
          res,
          "peer_verification.already_pending",
          StatusCodes.CONFLICT
        );
      }
      throw error;
    }

    const guardUser = await User.findById(existing.guardId).select("name").lean();
    try {
      await notifyPeerVerificationColleagues({
        senderId: String(req.user._id),
        colleagueIds,
        guardName: guardUser?.name || "the employee",
        siteId: String(existing.siteId),
        attendanceId: existing.attendanceId ? String(existing.attendanceId) : null,
        peerVerificationId: String(existing._id),
        deadlineMinutes,
      });
    } catch (error) {
      existing.assignedColleagueIds = previous.assignedColleagueIds;
      existing.colleagueId = previous.colleagueId;
      existing.photoUrl = previous.photoUrl;
      existing.location = previous.location;
      existing.capturedAt = previous.capturedAt;
      existing.failureReason = previous.failureReason;
      existing.reviewedBy = previous.reviewedBy;
      existing.reviewedAt = previous.reviewedAt;
      existing.reviewNote = previous.reviewNote;
      existing.status = previous.status;
      existing.deadlineAt = previous.deadlineAt;
      existing.assignedBy = previous.assignedBy;
      await existing.save();
      throw error;
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.reassigned", {
      peerVerificationId: existing._id,
      status: existing.status,
      deadlineAt: existing.deadlineAt,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listAssignedPeerVerifications = async (req: Request, res: Response) => {
  try {
    await markExpiredPeerVerifications();
    const rows = await PeerVerification.find({
      assignedColleagueIds: req.user._id,
      status: PeerVerificationStatus.PENDING,
      isDeleted: 0,
    })
      .sort({ deadlineAt: 1 })
      .populate(peerVerificationPopulate)
      .lean();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "peer_verification.assigned_list",
      rows.map(mapPeerVerificationRow)
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const submitPeerVerification = async (req: Request, res: Response) => {
  try {
    await markExpiredPeerVerifications();
    const coordinates = req.body.coordinates || [];
    const row = await submitPeerVerificationPhoto({
      peerVerificationId: String(req.body.peerVerificationId),
      colleagueId: String(req.user._id),
      photoUrl: req.body.photo ? String(req.body.photo).trim() : "",
      submitNote: req.body.note ? String(req.body.note).trim() : "",
      longitude: Number(coordinates[0]),
      latitude: Number(coordinates[1]),
    });
    return prepareSuccessResponse(StatusCodes.OK, req, res, "peer_verification.verified", {
      peerVerificationId: row?._id,
      status: row?.status,
      capturedAt: row?.capturedAt,
      photoUrl: row?.photoUrl,
      submitNote: row?.submitNote,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
