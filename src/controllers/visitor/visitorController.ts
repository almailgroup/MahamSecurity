import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor } from "../../models/visitorModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { throwError } from "../../utils/handler/errorHandler";


export const createVisitor = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;
        const phoneCheck = checkValidPhoneNumber(mobile);
        if (!phoneCheck)
            throwError(
                "validation.mobile_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        const visitor = await Visitor.create({ name, mobile, checkIn, checkOut, vehicleNo, purpose, notes, guard: userId, site: userId });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.Visitor_created", { visitor });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export const getVisitor = async(req: Request, res: Response) => {
    try {
        
    } catch (error) {
        
    }
}

export default {
    createVisitor,
    getVisitor
}