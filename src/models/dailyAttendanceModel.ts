import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { DailyAttendanceStatus, DailyAttendanceType } from "../utils/enum";

export interface IDailyAttendance extends Document {
  guardId: mongoose.ObjectId;
  companyId: mongoose.ObjectId;
  date: Date;
  status: DailyAttendanceStatus;
  type: DailyAttendanceType;
  attendanceIds: mongoose.ObjectId[]; // Array of attendance IDs for the day
  leaveId?: mongoose.ObjectId;
  holidayId?: mongoose.ObjectId;
  scheduleId?: mongoose.ObjectId;
  availabilityId?: mongoose.ObjectId;
  notes?: string;
  isActive: number;
  isDeleted: number;
  createdAt: Date;
  updatedAt: Date;
}

const dailyAttendanceSchema = new Schema<IDailyAttendance>(
  {
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    status: {
      type: Number,
      enum: DailyAttendanceStatus,
      required: true,
    },
    type: {
      type: Number,
      enum: DailyAttendanceType,
      required: true,
    },
    attendanceIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
    }],
    leaveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.LeaveModel,
    },
    holidayId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.HolidaySettingModal,
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
    },
    availabilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AvailabilitySettingModal,
    },
    notes: {
      type: String,
    },
    isActive: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
    isDeleted: {
      type: Number,
      default: 0,
      comment: "0 -> No | 1 -> Yes",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
dailyAttendanceSchema.index({ guardId: 1, date: 1 });
dailyAttendanceSchema.index({ companyId: 1, date: 1 });
dailyAttendanceSchema.index({ status: 1 });
dailyAttendanceSchema.index({ type: 1 });
dailyAttendanceSchema.index({ attendanceIds: 1 });

export const DailyAttendance = model<IDailyAttendance>(
  AppStatic.modelConstants.DailyAttendance,
  dailyAttendanceSchema
);
