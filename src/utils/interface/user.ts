import { Types } from "mongoose";

export interface UserPayload {
    _id: Types.ObjectId
    email?: string
    mobile?: string
    firstName?: string
    lastName?: string
    role?: number
}


export interface SendMobileOtpBodyPayload {
    email: string
}



