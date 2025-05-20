import { Request, Response } from "express";
import { Attendance } from "../../models/attendanceModel";
import mongoose from "mongoose";

export const checkIn = async (req: Request, res: Response) => {
    try {
        const { 
            userId, 
            shiftId, 
            ipAddress, 
            deviceInfo,
            checkInLocation 
        } = req.body;

        // Validate required fields
        if (!userId || !shiftId) {
            return res.status(400).json({
                success: false,
                message: "User ID and Shift ID are required"
            });
        }

        // Check if user already has an active check-in
        const existingAttendance = await Attendance.findOne({
            userId: new mongoose.Schema.Types.ObjectId(userId),
            checkOut: null,
            isDeleted: 0
        });

        if (existingAttendance) {
            return res.status(400).json({
                success: false,
                message: "User already has an active check-in"
            });
        }

        // Create new attendance record
        const attendance = new Attendance({
            userId: new mongoose.Schema.Types.ObjectId(userId),
            shiftId: new mongoose.Schema.Types.ObjectId(shiftId),
            checkIn: new Date(),
            ipAddress,
            deviceInfo,
            checkInLocation: checkInLocation ? {
                address: checkInLocation.address,
                countryId: checkInLocation.countryId ? new mongoose.Schema.Types.ObjectId(checkInLocation.countryId) : null,
                stateId: checkInLocation.stateId ? new mongoose.Schema.Types.ObjectId(checkInLocation.stateId) : null,
                cityId: checkInLocation.cityId ? new mongoose.Schema.Types.ObjectId(checkInLocation.cityId) : null,
                location: checkInLocation.location
            } : undefined,
            isDeleted: 0
        });

        await attendance.save();

        return res.status(200).json({
            success: true,
            message: "Check-in successful",
            data: attendance
        });

    } catch (error) {
        console.error("Check-in error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
};

export const checkOut = async (req: Request, res: Response) => {
    try {
        const { 
            userId, 
            ipAddress, 
            deviceInfo,
            checkOutLocation 
        } = req.body;

        // Validate required fields
        if (!userId) {
            return res.status(400).json({
                success: false,
                message: "User ID is required"
            });
        }

        // Find active attendance record
        const attendance = await Attendance.findOne({
            userId: new mongoose.Schema.Types.ObjectId(userId),
            autoCheckedOut:false,
            checkOut: null,
            isDeleted: 0
        });

        if (!attendance) {
            return res.status(404).json({
                success: false,
                message: "No active check-in found for this user"
            });
        }

        // Update attendance record with check-out details
        attendance.checkOut = new Date();
        attendance.ipAddress = ipAddress || attendance.ipAddress;
        attendance.deviceInfo = deviceInfo || attendance.deviceInfo;
        
        if (checkOutLocation) {
            attendance.checkOutLocation = {
                address: checkOutLocation.address,
                countryId: checkOutLocation.countryId ? new mongoose.Schema.Types.ObjectId(checkOutLocation.countryId) : null,
                stateId: checkOutLocation.stateId ? new mongoose.Schema.Types.ObjectId(checkOutLocation.stateId) : null,
                cityId: checkOutLocation.cityId ? new mongoose.Schema.Types.ObjectId(checkOutLocation.cityId) : null,
                location: checkOutLocation.location
            };
        }

        await attendance.save();

        return res.status(200).json({
            success: true,
            message: "Check-out successful",
            data: attendance
        });

    } catch (error) {
        console.error("Check-out error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
}; 