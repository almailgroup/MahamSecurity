import { NextFunction, Request, Response } from "express"
import { Doctor } from "../models/doctorModel"
import { throwError } from "../utils/common"

const isSubscribedAuth = (type: number) => async (req: Request, res: Response, next: NextFunction) => {
    const { _id } = req.user
    if (_id && type == 2) {
        const doctor = await Doctor.findOne({ _id, status: 1 }).select('subscribed')
        if (!doctor?.subscribed) return throwError('Please subscribed a plan', 403)
    }
    next()
}

export default isSubscribedAuth