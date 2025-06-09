import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Instruction } from "../../models/instructionModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose, { Types, PipelineStage } from "mongoose";
import { findUserByType } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";

export const createInstruction = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { site, title, description } = req.body;
    const findSite = await findUserByType(site, UserType.SITES)
    if (!findSite) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);

    const instruction = await Instruction.create({ site, title, description, company: userId });
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "instruction.Instruction_created");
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
    const userId = (req.user as UserPayload)._id;

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const search = (req.query.search as string)?.trim() || "";
    const siteId = req.query.siteId as string;
    const skip = page && limit ? (page - 1) * limit : 0;
    const query: Record<string, any> = { isDeleted: 0 };
    if ([UserType.SITES].includes(req.user.userType)) {
      query.site = userId;
    } else {
      query.company = userId;
    }

    if (siteId) {
      query.site = siteId;
    }

    // Create aggregation pipeline
    const pipeline: PipelineStage[] = [
      { $match: query },
      {
        $lookup: {
          from: 'users',
          localField: 'site',
          foreignField: '_id',
          as: 'siteData'
        }
      },
      { $unwind: '$siteData' }
    ];

    // Add search condition if search term exists
    if (search) {
      pipeline.push({
        $match: {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { 'siteData.name': { $regex: search, $options: 'i' } }
          ]
        }
      });
    }

    // Add pagination
    pipeline.push(
      { $skip: skip },
      { $limit: limit || 0 },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          company: 1,
          site: {
            _id: '$siteData._id',
            name: '$siteData.name',
            email: '$siteData.email',
            mobile: '$siteData.mobile',
            address: '$siteData.address',
            location: '$siteData.location'
          }
        }
      }
    );

    // Get total count with search condition
    const countPipeline: PipelineStage[] = [
      { $match: query },
      {
        $lookup: {
          from: 'users',
          localField: 'site',
          foreignField: '_id',
          as: 'siteData'
        }
      },
      { $unwind: '$siteData' }
    ];

    if (search) {
      countPipeline.push({
        $match: {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { 'siteData.name': { $regex: search, $options: 'i' } }
          ]
        }
      });
    }

    countPipeline.push({ $count: 'total' });

    const [instructions, totalCount] = await Promise.all([
      Instruction.aggregate(pipeline),
      Instruction.aggregate(countPipeline)
    ]);

    const total = totalCount[0]?.total || 0;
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
    const { _id, title, description, site } = req.body;
    const userId = (req.user as UserPayload)._id;

    const instruction = await Instruction.findOne({ _id, company: userId, isDeleted: 0 });

    if (!instruction) {
      return throwError("instruction.Instruction_not_found", StatusCodes.NOT_FOUND);
    }

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description !== undefined) updateData.description = description;

    await Instruction.findByIdAndUpdate(
      _id,
      { $set: updateData },
      { new: true}
    );

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "instruction.Instruction_updated");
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
    const userId = (req.user as UserPayload)._id;
    if (!instructionId || typeof instructionId !== 'string') {
      return throwError("instruction.Instruction_id_required", StatusCodes.BAD_REQUEST);
    }

    const instruction = await Instruction.findOne({ _id: instructionId, company: userId, isDeleted: 0 });

    if (!instruction) {
      return await prepareErrorResponse(req, res, "instruction.Instruction_not_found", StatusCodes.NOT_FOUND)
    }

    if (instruction.isDeleted === 1) {
      return await prepareErrorResponse(req, res, "instruction.Instruction_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    instruction.isDeleted = 1;
    await instruction.save();
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "instruction.Instruction_deleted"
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
    const userId = (req.user as UserPayload)._id;
    if (!instructionId || !Types.ObjectId.isValid(instructionId)) {
      return throwError("instruction.Invalid_instructionId", StatusCodes.BAD_REQUEST);
    }

    const instruction = await Instruction.findOne({
      _id: instructionId,
      company: userId,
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
      newStatus === 1
        ? "instruction.Instruction_activated"
        : "instruction.Instruction_deactivated";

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
  updateInstructionStatus
}
