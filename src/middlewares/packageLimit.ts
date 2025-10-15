import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { checkPackageLimits } from "../utils/helper/userHelper";
import { getCompanyId } from "../utils/helper/userHelper";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";

export const checkPackageLimitMiddleware = (type: UserType) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId: any = await getCompanyId(req);
      await checkPackageLimits(companyId, type);
      next();
    } catch (error: any) {
      return await prepareErrorResponse(
        req,
        res,
        error.message || "error.internal_server_error",
        error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
      );
    }
  };
};
