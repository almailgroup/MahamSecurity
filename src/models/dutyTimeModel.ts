import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export enum dayDocs {
    MONDAY = 0,
    TUESDAY = 1,
    WEDNESDAY = 2,
    THURSDAY = 3,
    FRIDAY = 4,
    SATURDAY = 5,
    SUNDAY = 6,
}

export interface WorkingTime {
    dutyType: mongoose.ObjectId;
    day: number; // 0-6 for days of the week
    fromTime: string;
    toTime: string;
}

const workingTimeSchema = new Schema<WorkingTime>({
    dutyType: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.DutyTimeTypeModel
    },
    day: { type: Number, enum: dayDocs },
    fromTime: { type: String },
    toTime: { type: String },
});

export interface dutyTimeModelDoc {
    title: string;
    companyName: string;
    avgHoursPerDay: number;
    notes: string;
    workingTime: WorkingTime[];
    isActive: number;
    isDeleted: number;
}

const dutyTimeModelSchema = new Schema<dutyTimeModelDoc>({
    title: { type: String, trim: true },
    companyName: { type: String, trim: true },
    avgHoursPerDay: { type: Number },
    notes: { type: String },
    workingTime: [workingTimeSchema],
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true })

export const DutyTime = model<dutyTimeModelDoc>(AppStatic.modelConstants.DutyTimeModel, dutyTimeModelSchema)