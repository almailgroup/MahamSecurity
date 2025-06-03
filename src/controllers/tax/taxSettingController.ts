import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { getCompanyId } from "../../utils/helper/userHelper";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { TaxSetting } from "../../models/taxSettingModel";
import { throwError } from "../../utils/handler/errorHandler";

export const createtaxSetting = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const { countryId, taxSlabs } = req.body;

        // Check if tax setting already exists for company & country
        const existing = await TaxSetting.findOne({
            company: companyId,
            countryId,
            isDeleted: 0,
        });

        if (existing) {
            return await prepareErrorResponse(
                req,
                res,
                "taxSetting.already_exists",
                StatusCodes.CONFLICT
            );
        }

        const newTaxSetting = new TaxSetting({
            company: companyId,
            countryId,
            taxSlabs,
        });

        await newTaxSetting.save();

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "taxSetting.created_successfully",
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

export const gettaxSetting = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;

        const companyId: any = await getCompanyId(req);

        const query: any = {
            isDeleted: 0,
            company: companyId,
        };

        const projection = "countryId taxSlabs isDeleted createdAt updatedAt";

        const [taxSettings, total] = await Promise.all([
            TaxSetting.find(query)
                .select(projection)
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .populate({
                    path: "company",
                    select: "name email"  // select only relevant company fields
                })
                .populate({
                    path: "countryId",
                    select: "name code"  // select country name and code, adjust per your schema
                }),
            TaxSetting.countDocuments(query),
        ]);

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, taxSettings, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const updatetaxSetting = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { _id, countryId, taxSlabs } = req.body;

    const existingTaxSetting = await TaxSetting.findOne({
      _id,
      company: companyId,
      isDeleted: 0,
    });

    if (!existingTaxSetting) {
      return throwError("taxSetting.not_found", StatusCodes.NOT_FOUND);
    }

    // Check for country conflict
    if (countryId && countryId !== existingTaxSetting.countryId.toString()) {
      const countryConflict = await TaxSetting.findOne({
        company: companyId,
        countryId,
        isDeleted: 0,
        _id: { $ne: _id },
      });

      if (countryConflict) {
        return await prepareErrorResponse(
          req,
          res,
          "taxSetting.already_exists_for_country",
          StatusCodes.CONFLICT
        );
      }
    }

    // Compare changes
    const isSameCountry = !countryId || countryId === existingTaxSetting.countryId.toString();
    const isSameTaxSlabs =
      !taxSlabs ||
      JSON.stringify(taxSlabs) === JSON.stringify(existingTaxSetting.taxSlabs);

    if (isSameCountry && isSameTaxSlabs) {
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "taxSetting.already_updated"
      );
    }

    // Apply updates
    if (countryId) existingTaxSetting.countryId = countryId;
    if (taxSlabs) existingTaxSetting.taxSlabs = taxSlabs;

    await existingTaxSetting.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "taxSetting.updated_successfully"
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
    createtaxSetting,
    gettaxSetting,
    updatetaxSetting,
};
