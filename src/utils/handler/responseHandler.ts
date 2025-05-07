interface Metadata {
    page: number
    perPage: number
    total: number
}
import { Request, Response } from "express";
import encryptedData from "../../middlewares/secure/encryptData"


const prepareSuccessResponse = async (statusCode: number = 200, req: Request, res: Response, message: string, data?: any) => {
    const isEnvTest = req.headers['env'] == 'test'
    if (isEnvTest) {
        return res.status(statusCode).json({ data, message });
    }
    let encData = await encryptedData.EncryptedData({ data, message })
    return res.status(statusCode).send(encData);
}

const preparePaginationResponse = async (statusCode: number = 200, req: Request, res: Response, data: any, meta: any) => {
    const isEnvTest = req.headers['env'] == 'test'
    if (isEnvTest) {
        return res.status(statusCode).json({ data, meta });
    }
    let encData = await encryptedData.EncryptedData({ data, meta })
    return res.status(statusCode).send(encData);
}


export { prepareSuccessResponse, preparePaginationResponse }