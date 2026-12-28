import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Instruction } from "../../models/instructionModel";
import { User } from "../../models/userModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { Types } from "mongoose";
import { findUserByType, getCompanyId } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";

/**
 * Which instructions the caller may change: a site management account only its own site's;
 * a company owner or company staff their company's (staff work for their companyId, not their
 * own id, which matched nothing before).
 */
const getInstructionScopeFilter = async (req: Request) => {
  const user = req.user as UserPayload;
  if (user.userType === UserType.SITE_MANAGEMENT) {
    return { site: user._id };
  }
  return { company: await getCompanyId(req) };
};

export const createInstruction = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const companyId = await getCompanyId(req);
    let { site, title, description } = req.body;
    if (user.userType === UserType.SITE_MANAGEMENT) {
      site = String(user._id);
    }
    if (!site || !Types.ObjectId.isValid(String(site))) {
      return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
    }
    const findSite = await findUserByType(site, UserType.SITE_MANAGEMENT);
    if (!findSite) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
    // The site must belong to the caller's company.
    const siteOwner = await User.findOne({ _id: findSite._id, companyId }).select("_id").lean();
    if (!siteOwner) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);

    const instruction = await Instruction.create({ site, title, description, company: companyId });
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "instruction.Instruction_created"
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

export const getInstructions = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType } = req.user as UserPayload;

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const search = (req.query.search as string)?.trim() || "";
    const siteId = req.query.siteId as string;
    const skip = page && limit ? (page - 1) * limit : 0;
    const matchStage: Record<string, any> = { isDeleted: 0 };

    if (userType === UserType.SITE_MANAGEMENT) {
      matchStage.site = userId;
    } else if (userType === UserType.SITE_SUPERVISOR) {
      matchStage.site = {
        $in: await getSiteSupervisorAssignedSiteIds(userId),
      };
    } else {
      matchStage.company = await getCompanyId(req);
    }

    if (
      siteId &&
      Types.ObjectId.isValid(siteId) &&
      userType !== UserType.SITE_MANAGEMENT &&
      userType !== UserType.SITE_SUPERVISOR
    ) {
      matchStage.site = new Types.ObjectId(siteId);
    }

    // Create aggregation pipeline
    const pipeline: any[] = [
      { $match: matchStage },
      {
        $lookup: {
          from: "users",
          localField: "site",
          foreignField: "_id",
          as: "siteData",
        },
      },
      { $unwind: { path: "$siteData", preserveNullAndEmptyArrays: true } },
      { $match: { "siteData.isDeleted": { $ne: 1 } } },
    ];

    // Add search condition if search term exists
    if (search) {
      pipeline.push({
        $match: {
          $or: [
            { title: { $regex: search, $options: "i" } },
            { "siteData.name": { $regex: search, $options: "i" } },
          ],
        },
      });
    }

    // Add pagination
    pipeline.push({
      $facet: {
        data: [
          { $sort: { createdAt: -1 } },
          ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          {
            $project: {
              _id: 1,
              title: 1,
              description: 1,
              company: 1,
              "site._id": "$siteData._id",
              "site.name": "$siteData.name",
              "site.email": "$siteData.email",
              "site.mobile": "$siteData.mobile",
              "site.address": "$siteData.address",
              "site.location": "$siteData.location",
              "site.isDeleted": "$siteData.isDeleted",
              "site.isActive": "$siteData.isActive",
            },
          },
        ],
        totalCount: [{ $count: "count" }],
      },
    });

    const result = await Instruction.aggregate(pipeline);
    const instructions = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;
    const meta = { total, page: page || 1, limit: limit || total };

    return await preparePaginationResponse(StatusCodes.OK, req, res, instructions, meta);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateInstruction = async (req: Request, res: Response) => {
  try {
    const { _id, title, description } = req.body;

    const instruction = await Instruction.findOne({ _id, ...(await getInstructionScopeFilter(req)), isDeleted: 0 });

    if (!instruction) {
      return throwError("instruction.Instruction_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if the site is deleted
    const siteData = await findUserByType(instruction.site.toString(), UserType.SITE_MANAGEMENT);
    if (!siteData || siteData.isDeleted === 1) {
      return await prepareErrorResponse(
        req,
        res,
        "instruction.Instruction_belongs_to_deleted_site",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description !== undefined) updateData.description = description;

    await Instruction.findByIdAndUpdate(_id, { $set: updateData }, { new: true });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "instruction.Instruction_updated"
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

export const deleteInstruction = async (req: Request, res: Response) => {
  try {
    const instructionId = req.query.instructionId as string;
    if (!instructionId || typeof instructionId !== "string") {
      return throwError("instruction.Instruction_id_required", StatusCodes.BAD_REQUEST);
    }

    const instruction = await Instruction.findOne({
      _id: instructionId,
      ...(await getInstructionScopeFilter(req)),
      isDeleted: 0,
    });

    if (!instruction) {
      return await prepareErrorResponse(
        req,
        res,
        "instruction.Instruction_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    if (instruction.isDeleted === 1) {
      return await prepareErrorResponse(
        req,
        res,
        "instruction.Instruction_already_deleted",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }
    instruction.isDeleted = 1;
    await instruction.save();
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "instruction.Instruction_deleted"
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

export const updateInstructionStatus = async (req: Request, res: Response) => {
  try {
    const instructionId = req.query.instructionId as string;
    if (!instructionId || !Types.ObjectId.isValid(instructionId)) {
      return throwError("instruction.Invalid_instructionId", StatusCodes.BAD_REQUEST);
    }

    const instruction = await Instruction.findOne({
      _id: instructionId,
      ...(await getInstructionScopeFilter(req)),
      isDeleted: 0,
    });

    if (!instruction) {
      return throwError("instruction.Instruction_not_found", StatusCodes.NOT_FOUND);
    }

    // Toggle active status
    const newStatus = instruction.isActive === 1 ? 2 : 1;

    instruction.isActive = newStatus;
    await instruction.save();

    const message =
      newStatus === 1 ? "instruction.Instruction_activated" : "instruction.Instruction_deactivated";

    return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    console.error("Error updating instruction status:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  createInstruction,
  getInstructions,
  updateInstruction,
  deleteInstruction,
  updateInstructionStatus,
};
