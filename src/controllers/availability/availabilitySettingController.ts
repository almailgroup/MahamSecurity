import { Request, Response } from 'express';
import { AvailabilitySetting } from '../../models/availabilitySettingModel';
import { UserPayload } from '../../utils/interface/user';
import { prepareErrorResponse, prepareSuccessResponse } from '../../utils/handler/responseHandler';
import { StatusCodes } from 'http-status-codes';
import { throwError } from '../../utils/handler/errorHandler';

export const upsertAvailabilitySetting = async (req: Request, res: Response) => {
    try {
        const { days } = req.body;
        const userId = (req.user as UserPayload)._id;

        const existingSetting = await AvailabilitySetting.findOne({ user: userId });

        if (existingSetting) {
            const isSame =
                days.length === existingSetting.days.length &&
                days.every((d: number) => existingSetting.days.includes(d));

            if (isSame) {
                return await prepareSuccessResponse(
                    StatusCodes.OK,
                    req,
                    res,
                    'availabilitySetting.Availability_setting_already_updated'
                );
            }

            // If days differ, update
            existingSetting.days = days;
            await existingSetting.save();

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                'availabilitySetting.Availability_setting_updated'
            );
        }

        // No existing setting, create new
        const newSetting = new AvailabilitySetting({ user: userId, days });
        await newSetting.save();

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            'availabilitySetting.Availability_setting_created',
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || 'error.internal_server_error',
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getAvailabilitySetting = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;

        const availabilitySetting = await AvailabilitySetting.findOne({ user: userId }).select('_id days user ');

        if (!availabilitySetting) {
            return throwError('availabilitySetting.Availability_setting_not_found', StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            'availabilitySetting.Availability_setting_fetched',
            availabilitySetting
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

export default {
    upsertAvailabilitySetting,
    getAvailabilitySetting
};
