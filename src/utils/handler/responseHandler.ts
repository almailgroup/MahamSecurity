interface Metadata {
    page: number;
    perPage: number;
    total: number;
}
import { Request, Response } from "express";
import encryptedData from "../../middlewares/secure/encryptData";

const prepareSuccessResponse = async (
    statusCode: number = 200,
    req: Request,
    res: Response,
    messageKey?: string,
    data?: any,
    options: any = {}
) => {
    const isEnvTest = req.headers["env"] === "test";

    const responsePayload: any = {};

    // Set message if messageKey is provided
    if (messageKey) {
        const localizedMessage = req.t(messageKey, options);
        responsePayload.message = localizedMessage;
    }

    if (data !== undefined && data !== "" && data !== null) {
        responsePayload.data = data;
    }

    if (isEnvTest) {
        return res.status(statusCode).json(responsePayload);
    }

    const encData = await encryptedData.EncryptedData(responsePayload);
    return res.status(statusCode).send(encData);
};

const preparePaginationResponse = async (
    statusCode: number = 200,
    req: Request,
    res: Response,
    data: any,
    meta: any
) => {
    const isEnvTest = req.headers["env"] == "test";
    if (isEnvTest) {
        return res.status(statusCode).json({ data, meta });
    }
    let encData = await encryptedData.EncryptedData({ data, meta });
    return res.status(statusCode).send(encData);
};

async function prepareErrorResponse(
    req: Request,
    res: Response,
    messageKey: any,
    statusCode: any,
    fieldErrors?: Record<string, string>
) {
    const localizedMessage = req.t(messageKey);
    if (fieldErrors && Object.keys(fieldErrors).length > 0) {
        const normalizedFieldErrors = Object.fromEntries(
            Object.entries(fieldErrors).map(([field, message]) => [
                field,
                typeof message === "string" ? message : String(message),
            ])
        ) as Record<string, string>;
        return res.status(statusCode).json({ error: normalizedFieldErrors });
    }
    return res.status(statusCode).json({ error: localizedMessage });
}

export {
    prepareSuccessResponse,
    preparePaginationResponse,
    prepareErrorResponse,
};
