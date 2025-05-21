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

        if (annualPaidLeave === undefined || annualCompOffsLeave === undefined || annualFloaterLeave === undefined) {
            return throwError("leaveSetting.Missing_required_fields", StatusCodes.BAD_REQUEST);
        }

        const existing = await LeaveSetting.findOne({ user: companyId });

        if (existing) {
            if (
                existing.annualPaidLeave === annualPaidLeave &&
                existing.annualCompOffsLeave === annualCompOffsLeave &&
                existing.annualFloaterLeave === annualFloaterLeave
            ) {
                return throwError("leaveSetting.Leave_setting_already_updated", StatusCodes.BAD_REQUEST);
            }
            existing.annualPaidLeave = annualPaidLeave || existing.annualPaidLeave;
            existing.annualCompOffsLeave = annualCompOffsLeave || existing.annualCompOffsLeave;
            existing.annualFloaterLeave = annualFloaterLeave || existing.annualFloaterLeave;
            await existing.save();

            return prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_updated", existing);
        }

        const newSetting = new LeaveSetting({ user: companyId, annualPaidLeave, annualCompOffsLeave, annualFloaterLeave });
        await newSetting.save();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_created", newSetting);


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
        const existing = await LeaveSetting.find({ user: companyId }).select("-createdAt -updatedAt -__v");
        if (!existing) {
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
