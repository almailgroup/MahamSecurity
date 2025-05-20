import { Request, Response } from 'express';
import { AvailabilitySetting } from '../models/availabilitySettingModel';
import { Days } from '../utils/enum';

export const addAvailabilitySetting = async (req: Request, res: Response) => {
    try {
        const { days } = req.body;
        const userId = req.user._id;

        const availabilitySetting = new AvailabilitySetting({
            user: userId,
            days: days
        });

        await availabilitySetting.save();

        res.status(201).json({
            success: true,
            data: availabilitySetting
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: 'Error creating availability setting',
            error: error?.message || 'Unknown error'
        });
    }
};

export const updateAvailabilitySetting = async (req: Request, res: Response) => {
    try {
        const { days } = req.body;
        const userId = req.user._id;

        const availabilitySetting = await AvailabilitySetting.findOneAndUpdate(
            { user: userId },
            { days: days },
            { new: true, runValidators: true }
        );

        if (!availabilitySetting) {
            return res.status(404).json({
                success: false,
                message: 'Availability setting not found'
            });
        }

        res.status(200).json({
            success: true,
            data: availabilitySetting
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: 'Error updating availability setting',
            error: error?.message || 'Unknown error'
        });
    }
};

export const getAvailabilitySetting = async (req: Request, res: Response) => {
    try {
        const userId = req.user._id;

        const availabilitySetting = await AvailabilitySetting.findOne({ user: userId });

        if (!availabilitySetting) {
            return res.status(404).json({
                success: false,
                message: 'Availability setting not found'
            });
        }

        res.status(200).json({
            success: true,
            data: availabilitySetting
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: 'Error fetching availability setting',
            error: error?.message || 'Unknown error'
        });
    }
}; 