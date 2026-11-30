import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface attendanceModelDoc {
    userId: mongoose.ObjectId;
    schedulingId: mongoose.ObjectId;
    checkIn: Date;
    checkOut: Date;
    ipAddress: string;
    deviceInfo: string;
    autoCheckedOut: boolean;
    manualCheckIn: boolean;
    manualCheckInBy: mongoose.ObjectId;
    manualCheckOut: boolean;
    manualCheckOutBy: mongoose.ObjectId;
    checkInLocation: {
        address: {
            fullAddress: string;
            country: string;
            state: string;
            city: string;
            street: string;
            zipCode: string;
        };
        countryId: mongoose.ObjectId;
        stateId: mongoose.ObjectId;
        cityId: mongoose.ObjectId;
        location: {
            type: string;
            coordinates: [number, number];
        };
    };
    checkOutLocation: {
        address: {
            fullAddress: string;
            country: string;
            state: string;
            city: string;
            street: string;
            zipCode: string;
        };
        countryId: mongoose.ObjectId;
        stateId: mongoose.ObjectId;
        cityId: mongoose.ObjectId;
        location: {
            type: string;
            coordinates: [number, number];
        };
    };
    selfieVerifications?: {
        imageUrl: string;
        latitude: number;
        longitude: number;
        capturedAt: Date;
    };
    checkOutSelfieVerifications?: {
        imageUrl: string;
        latitude: number;
        longitude: number;
        capturedAt: Date;
    };
    checkInApprovalStatus?: number | null;
    checkOutApprovalStatus?: number | null;
    gracePolicySnapshot?: {
        lateCheckInTime: number;
        earlyCheckOutTime: number;
        sourceType: string;
        sourceId?: mongoose.Types.ObjectId | string | null;
        policyVersion: number;
        resolvedAt: Date;
    } | null;
    isDeleted: number;
}

const attendanceModelSchema = new Schema<attendanceModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        schedulingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.SchedulingModel,
            required: true,
        },
        checkIn: {
            type: Date,
            default: null,
        },
        checkOut: {
            type: Date,
            default: null,
        },
        ipAddress: {
            type: String,
            default: null,
        },
        deviceInfo: {
            type: String,
            default: null,
        },
        autoCheckedOut: {
            type: Boolean,
            default: false,
        },
        manualCheckIn: {
            type: Boolean,
            default: false,
        },
        manualCheckInBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        manualCheckOut: {
            type: Boolean,
            default: false,
        },
        manualCheckOutBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        checkInLocation: {
            address: {
                fullAddress: String,
                country: String,
                state: String,
                city: String,
                street: String,
                zipCode: String,
            },
            countryId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.CountriesModel,
            },
            stateId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.StateModel,
            },
            cityId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.CityModel,
            },
            location: {
                type: {
                    default: "Point",
                    type: String,
                },
                coordinates: {
                    default: [0, 0],
                    type: [Number],
                },
            },
        },
        checkOutLocation: {
            address: {
                fullAddress: String,
                country: String,
                state: String,
                city: String,
                street: String,
                zipCode: String,
            },
            countryId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.CountriesModel,
            },
            stateId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.StateModel,
            },
            cityId: {
                type: mongoose.Types.ObjectId,
                ref: AppStatic.modelConstants.CityModel,
            },
            location: {
                type: {
                    default: "Point",
                    type: String,
                },
                coordinates: {
                    default: [0, 0],
                    type: [Number],
                },
            },
        },
        selfieVerifications: {
            imageUrl: {
                type: String,
            },
            latitude: {
                type: Number,
            },
            longitude: {
                type: Number
            },
            capturedAt: {
                type: Date,
            },
        },
        checkOutSelfieVerifications: {
            imageUrl: {
                type: String,
            },
            latitude: {
                type: Number,
            },
            longitude: {
                type: Number,
            },
            capturedAt: {
                type: Date,
            },
        },
        checkInApprovalStatus: {
            type: Number,
            default: null,
        },
        checkOutApprovalStatus: {
            type: Number,
            default: null,
        },
        gracePolicySnapshot: {
            lateCheckInTime: { type: Number },
            earlyCheckOutTime: { type: Number },
            sourceType: { type: String },
            sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
            policyVersion: { type: Number, default: 1 },
            resolvedAt: { type: Date },
        },
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes",
        },
    },
    { timestamps: true }
);
attendanceModelSchema.index({ "checkInLocation.location": "2dsphere" });
attendanceModelSchema.index({ "checkOutLocation.location": "2dsphere" });
export const Attendance = model<attendanceModelDoc>(
    AppStatic.modelConstants.AttendanceModel,
    attendanceModelSchema
);
