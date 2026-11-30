import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { PolicyTemplate } from "../../models/policyTemplateModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";

export const addOrUpdatePolicyTemplate = async (req: Request, res: Response) => {
  try {
    const { _id, title, policyCode } = req.body;

    const codeUpper = policyCode.trim().toUpperCase();

    // Check for existing policyCode to avoid duplicates
    const query: any = { policyCode: codeUpper, isDeleted: 0 };
    if (_id) {
      query._id = { $ne: _id };
    }
    const duplicate = await PolicyTemplate.findOne(query);
    if (duplicate) {
      return throwError("policy.Policy_code_already_exists", StatusCodes.BAD_REQUEST);
    }

    if (_id) {
      const updated = await PolicyTemplate.findByIdAndUpdate(
        _id,
        { title, policyCode: codeUpper },
        { new: true }
      );
      if (!updated) {
        return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);
      }
      return prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_updated", updated);
    } else {
      const created = await PolicyTemplate.create({
        title,
        policyCode: codeUpper,
      });
      return prepareSuccessResponse(StatusCodes.CREATED, req, res, "policy.Policy_created", created);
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

export const getPolicyTemplates = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string) || "";

    const query: any = { isDeleted: 0 };
    if (search) {
      query.$or = [
        { "title.en": { $regex: search, $options: "i" } },
        { "title.hi": { $regex: search, $options: "i" } },
        { "title.ar": { $regex: search, $options: "i" } },
        { "title.ur": { $regex: search, $options: "i" } },
        { policyCode: { $regex: search, $options: "i" } },
      ];
    }

    const total = await PolicyTemplate.countDocuments(query);
    const list = await PolicyTemplate.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      list,
      { page, perPage: limit, total }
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

export const deletePolicyTemplate = async (req: Request, res: Response) => {
  try {
    const { _id } = req.body;
    if (!_id) {
      return throwError("policy.Policy_id_required", StatusCodes.BAD_REQUEST);
    }

    const deleted = await PolicyTemplate.findByIdAndUpdate(
      _id,
      { isDeleted: 1 },
      { new: true }
    );
    if (!deleted) {
      return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);
    }
    return prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_deleted", deleted);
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
  addOrUpdatePolicyTemplate,
  getPolicyTemplates,
  deletePolicyTemplate,
};
