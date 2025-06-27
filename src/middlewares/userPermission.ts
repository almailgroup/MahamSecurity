import { NextFunction, Request, Response } from "express";
import { UserType } from "../utils/enum";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";

export const checkUserPermissionMiddleware = (permission: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      console.log(req.user);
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