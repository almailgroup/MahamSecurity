interface Metadata {
    page: number
    perPage: number
    total: number
}
import { Request, Response } from "express";
import encryptedData from "../middlewares/secure/encryptData"


const prepareSuccessResponse = async (req: Request, res: Response, data: any, message?: string) => {
    const isEnvTest = req.headers['env'] == 'test'
    if (isEnvTest) {
        return { data, message }
    }
    let encData = await encryptedData.EncryptedData({ data, message })
    return encData
}

const preparePaginationResponse = async (req: Request, res: Response, data: any, meta: any, statusCode: any) => {
    const isEnvTest = req.headers['env'] == 'test'
    if (isEnvTest) {
        return { data, meta }
    }
    let encData = await encryptedData.EncryptedData({ data, meta })
    return encData
}


export { prepareSuccessResponse, preparePaginationResponse }