import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { DailyAttendanceStatus, DailyAttendanceType } from "../utils/enum";

interface IDailyAttendanceDocument extends Document {
  calculateAndUpdateHours(): Promise<void>;
}

export interface IDailyAttendance extends IDailyAttendanceDocument {
  guardId: mongoose.ObjectId;
  companyId: mongoose.ObjectId;
  date: Date;
  status: DailyAttendanceStatus;
  autoAttendanceStatus: DailyAttendanceStatus;
  type: DailyAttendanceType;
  attendanceIds: mongoose.ObjectId[]; // Array of attendance IDs for the day
  leaveId?: mongoose.ObjectId;
  holidayId?: mongoose.ObjectId;
  scheduleId?: mongoose.ObjectId;
  availabilityId?: mongoose.ObjectId;
  notes?: string;
  grossMinutes: number;
  effectiveMinutes: number;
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
    autoAttendanceStatus: {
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
    grossMinutes: {
      type: Number,
      default: 0,
      comment: "Total scheduled minutes (e.g., 480 for 8 hours)",
    },
    effectiveMinutes: {
      type: Number,
      default: 0,
      comment: "Total worked minutes (e.g., 450 for 7.5 hours)",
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

// Calculate minutes between two dates
const calculateMinutes = (startDate: Date, endDate: Date): number => {
  if (!startDate || !endDate) return 0;
  const diffInMs = endDate.getTime() - startDate.getTime();
  return Math.round(diffInMs / (1000 * 60)); // Convert to minutes
};

// Method to calculate and update minutes
dailyAttendanceSchema.methods.calculateAndUpdateHours = async function (): Promise<void> {
  try {
    // Calculate gross minutes from scheduling's shift
    if (this.scheduleId) {
      const scheduling = await mongoose.model(AppStatic.modelConstants.SchedulingModel)
        .findById(this.scheduleId)
        .populate('shiftId');

      if (scheduling && scheduling.shiftId) {
        const shift = scheduling.shiftId;
        // Convert shift time strings to Date objects for the current day
        const today = new Date(this.date);
        const [startHour, startMinute] = shift.startTime.split(':').map(Number);
        const [endHour, endMinute] = shift.endTime.split(':').map(Number);

        const startTime = new Date(today);
        startTime.setHours(startHour, startMinute, 0, 0);

        const endTime = new Date(today);
        endTime.setHours(endHour, endMinute, 0, 0);

        // If end time is before start time, it means the shift goes to next day
        if (endTime < startTime) {
          endTime.setDate(endTime.getDate() + 1);
        }

        const calculatedGrossMinutes = calculateMinutes(startTime, endTime);
        this.grossMinutes = Math.max(0, calculatedGrossMinutes);
        console.log("Gross minutes:", this.grossMinutes);
      }
    }

    // Calculate effective minutes from attendances
    if (this.attendanceIds && this.attendanceIds.length > 0) {
      const attendances = await mongoose.model(AppStatic.modelConstants.AttendanceModel).find({
        _id: { $in: this.attendanceIds },
        isDeleted: 0,
      });

      let totalEffectiveMinutes = 0;
      for (const attendance of attendances) {
        if (attendance.checkIn && attendance.checkOut) {
          const minutes = calculateMinutes(attendance.checkIn, attendance.checkOut);
          totalEffectiveMinutes += minutes;
          console.log("Minutes for attendance:", minutes);
        }
      }
      this.effectiveMinutes = Math.max(0, totalEffectiveMinutes);
      console.log("Total effective minutes:", this.effectiveMinutes);
    }
  } catch (error) {
    console.error('Error calculating minutes:', error);
  }
};

// Pre-save middleware to calculate minutes
dailyAttendanceSchema.pre('save', async function (next) {
  if (this.attendanceIds.length > 0 || this.scheduleId) {
    await this.calculateAndUpdateHours();
  }
  next();
});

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
