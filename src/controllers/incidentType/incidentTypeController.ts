import { Request, Response } from "express";
import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { IncidentType } from "../../models/incidentTypeModel";
import { IncidentReport } from "../../models/incidentReportModel";
import { throwError } from "../../utils/handler/errorHandler";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  multiLangTitleSearchFilter,
  normalizeMultiLangTitle,
} from "../../utils/helper/multiLangTitleHelper";

const DEFAULT_TYPES = [
  {
    en: "Theft",
    hi: "चोरी",
    ar: "سرقة",
    ur: "چوری",
  },
  {
    en: "Injury",
    hi: "चोट",
    ar: "إصابة",
    ur: "زخم",
  },
  {
    en: "Fire",
    hi: "आग",
    ar: "حريق",
    ur: "آگ",
  },
  {
    en: "Other",
    hi: "अन्य",
    ar: "أخرى",
    ur: "دیگر",
  },
];

async function migrateLegacyTitles() {
  await IncidentType.collection.updateMany({ title: { $type: "string" } }, [
    {
      $set: {
        title: {
          en: "$title",
          hi: "$title",
          ar: "$title",
          ur: "$title",
        },
      },
    },
  ]);
}

async function seedDefaultTypes() {
  await migrateLegacyTitles();
  const existingCount = await IncidentType.countDocuments({});
  if (existingCount > 0) return;

  await IncidentType.insertMany(
    DEFAULT_TYPES.map((title) => ({
      title,
      isActive: 1,
    }))
  );
}

export const createIncidentType = async (req: Request, res: Response) => {
  try {
    const { title } = req.body;

    await IncidentType.create({
      title: normalizeMultiLangTitle(title),
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "incident_type.created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getIncidentTypes = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = req.query.search as string;
    const isActive = req.query.isActive as string;

    await seedDefaultTypes();

    const query: any = {};

    if (search) {
      Object.assign(query, multiLangTitleSearchFilter(search));
    }

    if (isActive === "1" || isActive === "2") {
      query.isActive = Number(isActive);
    }

    const [rows, total] = await Promise.all([
      IncidentType.find(query)
        .select("title isActive")
        .skip(skip)
        .limit(limit || 0)
        .sort({ "title.en": 1 })
        .collation({ locale: "en", strength: 2 }),
      IncidentType.countDocuments(query),
    ]);

    return await preparePaginationResponse(StatusCodes.OK, req, res, rows, {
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

export const getActiveIncidentTypes = async (req: Request, res: Response) => {
  try {
    await seedDefaultTypes();

    const rows = await IncidentType.find({ isActive: 1 })
      .select("title")
      .sort({ "title.en": 1 })
      .collation({ locale: "en", strength: 2 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "incident_type.list_retrieved",
      rows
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

export const updateIncidentType = async (req: Request, res: Response) => {
  try {
    const { _id, title } = req.body;

    const incidentType = await IncidentType.findById(_id);
    if (!incidentType) {
      return throwError("incident_type.not_found", StatusCodes.NOT_FOUND);
    }

    incidentType.title = normalizeMultiLangTitle(title);
    await incidentType.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "incident_type.updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const toggleIncidentTypeStatus = async (req: Request, res: Response) => {
  try {
    const typeId = req.query.typeId as string;

    if (!typeId || !Types.ObjectId.isValid(typeId)) {
      return throwError("incident_type.id_invalid", StatusCodes.BAD_REQUEST);
    }

    const incidentType = await IncidentType.findById(typeId);

    if (!incidentType) {
      return throwError("incident_type.not_found", StatusCodes.NOT_FOUND);
    }

    const newStatus = incidentType.isActive === 1 ? 2 : 1;
    if (newStatus === 2) {
      const inUse = await IncidentReport.exists({
        incidentTypeId: typeId,
        isDeleted: 0,
      });
      if (inUse) {
        return throwError("incident_type.in_use", StatusCodes.BAD_REQUEST);
      }
    }

    incidentType.isActive = newStatus;
    await incidentType.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      newStatus === 1 ? "incident_type.activated" : "incident_type.deactivated"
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
  createIncidentType,
  getIncidentTypes,
  getActiveIncidentTypes,
  updateIncidentType,
  toggleIncidentTypeStatus,
};
