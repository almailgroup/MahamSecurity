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
    options: any = {}
) {
    let localizedMessage = req.t(messageKey, options);
    // i18n preloads at startup — reload once if a newly added key was missed.
    if (
      localizedMessage === messageKey &&
      typeof (req as any).i18n?.reloadResources === "function"
    ) {
      try {
        const lng = String(
          (req as any).language || req.headers.lang || "en"
        ).split("-")[0];
        await (req as any).i18n.reloadResources(lng, "translation");
        localizedMessage = req.t(messageKey, options);
      } catch {
        // keep original key/message if reload fails
      }
    }
    return res.status(statusCode).send({ error: localizedMessage });
}

export {
    prepareSuccessResponse,
    preparePaginationResponse,
    prepareErrorResponse,
};
