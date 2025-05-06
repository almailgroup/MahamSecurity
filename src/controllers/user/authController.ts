import { Request, Response } from "express";
import { prepareSuccessResponse } from "../../utils/responseHandler";
import { AppString } from "../../utils/common/AppString";

// =============================== DOCTOR AUTH CONTROLLER =============================== //

// Auth Ping
async function ping(req: Request, res: Response) {
    return await prepareSuccessResponse(
        200,
        req,
        res,
        AppString.doctor_ping,
    );
}

export default {
    ping,
}