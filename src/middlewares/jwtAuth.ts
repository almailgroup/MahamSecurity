import { NextFunction, Request, Response } from "express"
import { Types } from "mongoose"
import { throwError } from "../utils/common"
import { AppString } from "../utils/common/AppString"
// import { Admin } from "../models/adminModel"
import redisClient from "../utils/redisHelper"

const JwtAuth = (type: number) => async (req: Request, res: Response, next: NextFunction) => {
    // const token = getAccessToken(req)
    // let decodedToken

    // try {
    //     // verify token here
    //     decodedToken = verifyJwtToken(token)
    // } catch (error: any) {
    //     return throwError(error.message, 401)
    // }
    // if (!decodedToken) {
    //     return throwError(AppString.token_miss_match, 401)
    // }

    // let isValid: boolean
    // if (type === 3) {
    //     isValid = await checkAdminToeknInRedis(token, decodedToken.id)
    // } else {
    //     isValid = await checkToeknInRedis(token, decodedToken.id);
    // }
    // if (!isValid) return throwError(AppString.token_miss_match, 401)
    // let user: UserPayload;
    // if (type === 1) user = await findPatient(decodedToken.id)
    // if (type === 2) user = await findDoctor(decodedToken.id)
    // if (type === 3) user = await findAdmin(decodedToken.id)
    // req.user = user
    // next()
}

export async function checkAdminToeknInRedis(token: string, tokenKey: string): Promise<boolean> {
    const storedTokens = await redisClient.lrange(tokenKey, 0, -1);
    let permission = false;
    if (storedTokens?.length !== 0) {
        storedTokens.forEach((tokenData: string) => {
            const parsedTokenData = JSON.parse(tokenData);
            if (parsedTokenData.accessToken.toString() === token.toString()) {
                permission = true;
            }
        });
    }
    return permission
}

export async function checkToeknInRedis(token: string, tokenKey: string): Promise<boolean> {
    const storedTokens = await redisClient.get(tokenKey);
    if (!storedTokens) return false;
    const parsedTokenData = JSON.parse(storedTokens);
    if (parsedTokenData.accessToken.toString() === token.toString()) {
        return true;
    }
    return false;
}

export function getAccessToken(req: Request): string {
    const authHeader = req.get("Authorization")
    if (!authHeader) throwError(AppString.token_not_found, 401)
    const token = authHeader.split(" ")[1]
    return token
}

export default JwtAuth