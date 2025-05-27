import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { Request, Response } from "express";
import { LeaveSetting } from "../../models/leaveSettingModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";


export const createLeaveSetting = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { annualPaidLeave, annualCompOffsLeave, annualFloaterLeave } = req.body;

        if (!annualPaidLeave || !annualCompOffsLeave || !annualFloaterLeave) {
            return throwError("leaveSetting.Missing_required_fields", StatusCodes.BAD_REQUEST);
        }

        const leaveData = { annualPaidLeave, annualCompOffsLeave, annualFloaterLeave };
        const existing = await LeaveSetting.findOneAndUpdate(
            { user: companyId },
            leaveData,
            { new: true, upsert: true }
        );

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leaveSetting.Leave_setting_updated"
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

export const getLeaveSetting = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const existing = await LeaveSetting.find({ user: companyId }).select("-_id -user -createdAt -updatedAt -__v");
        if (existing.length == 0) {
            return throwError("leaveSetting.Leave_setting_not_found", StatusCodes.NOT_FOUND);
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_retrieved", existing);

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
    createLeaveSetting,
    getLeaveSetting
};
