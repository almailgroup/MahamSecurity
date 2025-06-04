import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { getCompanyId } from "../../utils/helper/userHelper";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { TaxSetting } from "../../models/taxSettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { Country } from "../../models/countriesModel";
import _ from "lodash";

const normalizeTaxSlabs = (slabs: any[]) => {
    return slabs.map((entry) => ({
        slab: {
            from: entry?.slab?.from ?? null,
            to: entry?.slab?.to ?? null,
        },
        rate: entry?.rate,
    }));
};

export const createOrUpdateTaxSetting = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { countryId, taxSlabs } = req.body;

    if (!countryId || !taxSlabs) {
      return prepareErrorResponse(req, res, "validation.invalid_input", StatusCodes.BAD_REQUEST);
    }

    // Validate if the country exists and is active
    const countryExists = await Country.findOne({ _id: countryId, isActive: 0 });

    if (!countryExists) {
      return prepareErrorResponse(req, res, "taxSetting.invalid_country", StatusCodes.BAD_REQUEST);
    }

    const existingTaxSetting = await TaxSetting.findOne({ company: companyId, countryId, isDeleted: 0 });

    if (existingTaxSetting) {
      const isSameTaxSlabs = _.isEqual(
        normalizeTaxSlabs(taxSlabs),
        normalizeTaxSlabs(existingTaxSetting.taxSlabs)
      );

      if (isSameTaxSlabs) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "taxSetting.already_updated");
      }

      existingTaxSetting.taxSlabs = taxSlabs;
      await existingTaxSetting.save();

      return prepareSuccessResponse(StatusCodes.OK, req, res, "taxSetting.updated_successfully");
    } else {
      const newTaxSetting = new TaxSetting({ company: companyId, countryId, taxSlabs });

      await newTaxSetting.save();

      return prepareSuccessResponse(StatusCodes.CREATED, req, res, "taxSetting.created_successfully");
    }
  } catch (error: any) {
    return prepareErrorResponse(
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

export default {
    createOrUpdateTaxSetting,
    gettaxSetting
};
