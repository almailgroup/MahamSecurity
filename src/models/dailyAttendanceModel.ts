import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  DailyAttendanceStatus,
  DailyAttendanceType,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  ManualEntryActionType,
  LeaveDurationType,
  LeaveType,
  DayFinalActionSource,
} from "../utils/enum";
import moment from "moment";
import { getAutoAttendanceStatus } from "../utils/helper/dailyAttendanceHelper";

interface IDailyAttendanceDocument extends Document {
  calculateAndUpdateHours(): Promise<void>;
}

export interface IDailyAttendance extends IDailyAttendanceDocument {
  assigneeId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  date: Date;
  status: DailyAttendanceStatus;
  autoAttendanceStatus: DailyAttendanceStatus;
  type: DailyAttendanceType;
  attendanceIds: mongoose.Types.ObjectId[]; // Array of attendance IDs for the day
  leaveId?: mongoose.Types.ObjectId;
  /** True when leave applies to this day. */
  hasLeaveApplied?: boolean;
  /** First half, second half, or full day. */
  leaveDurationType?: LeaveDurationType | null;
  /** Paid, unpaid, comp-off, or floater (from leave record). */
  leaveType?: LeaveType | null;
  holidayId?: mongoose.Types.ObjectId;
  scheduleId?: mongoose.Types.ObjectId;
  availabilityId?: mongoose.Types.ObjectId;
  notes?: string;
  /** True when late/early approval was rejected with a guard action on this day. */
  hasApprovalRejection?: boolean;
  /** AttendanceRejectionActionType when hasApprovalRejection is true. */
  approvalRejectionActionType?: AttendanceRejectionActionType | null;
  /** Unified day Final action source (approval vs selfie); manual entry stays separate. */
  dayFinalActionSource?: DayFinalActionSource | null;
  dayFinalActionAt?: Date | null;
  /** Same ints as AttendanceRejectionActionType. */
  dayFinalActionType?: AttendanceRejectionActionType | null;
  dayFinalActionPenaltyAmount?: number | null;
  dayFinalActionApprovalId?: mongoose.Types.ObjectId | null;
  /** When source is approval: LATE_CHECK_IN or EARLY_CHECK_OUT. */
  dayFinalActionApprovalType?: AttendanceApprovalType | null;
  dayFinalActionSelfieReminderId?: mongoose.Types.ObjectId | null;
  dayFinalActionPenaltyId?: mongoose.Types.ObjectId | null;
  /** True when a manual entry action was applied for this day (takes priority over approval rejection). */
  hasManualEntryAction?: boolean;
  manualEntryActionType?: ManualEntryActionType | null;
  manualEntryPenaltyAmount?: number | null;
  manualEntryRequestId?: mongoose.Types.ObjectId | null;
  manualEntryAppliedBy?: mongoose.Types.ObjectId | null;
  manualEntryAppliedAt?: Date | null;
  grossMinutes: number;
  effectiveMinutes: number;
  isActive: number;
  isDeleted: number;
  createdAt: Date;
  updatedAt: Date;
}

const dailyAttendanceSchema = new Schema<IDailyAttendance>(
  {
    assigneeId: {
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
      default: DailyAttendanceStatus.ABSENT,
      required: true,
    },
    type: {
      type: Number,
      enum: DailyAttendanceType,
      required: true,
    },
    attendanceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.AttendanceModel,
      },
    ],
    leaveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.LeaveModel,
    },
    hasLeaveApplied: {
      type: Boolean,
      default: false,
    },
    leaveDurationType: {
      type: Number,
      enum: LeaveDurationType,
      default: null,
    },
    leaveType: {
      type: Number,
      enum: LeaveType,
      default: null,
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
    hasApprovalRejection: {
      type: Boolean,
      default: false,
    },
    approvalRejectionActionType: {
      type: Number,
      default: null,
    },
    dayFinalActionSource: {
      type: Number,
      enum: DayFinalActionSource,
      default: null,
    },
    dayFinalActionAt: {
      type: Date,
      default: null,
    },
    dayFinalActionType: {
      type: Number,
      enum: AttendanceRejectionActionType,
      default: null,
    },
    dayFinalActionPenaltyAmount: {
      type: Number,
      default: null,
    },
    dayFinalActionApprovalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceApprovalModel,
      default: null,
    },
    dayFinalActionApprovalType: {
      type: Number,
      enum: AttendanceApprovalType,
      default: null,
    },
    dayFinalActionSelfieReminderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SelfieReminderRequestModel,
      default: null,
    },
    dayFinalActionPenaltyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.PenaltyModel,
      default: null,
    },
    hasManualEntryAction: {
      type: Boolean,
      default: false,
    },
    manualEntryActionType: {
      type: Number,
      enum: ManualEntryActionType,
      default: null,
    },
    manualEntryPenaltyAmount: {
      type: Number,
      default: null,
    },
    manualEntryRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.ManualEntryRequestModel,
      default: null,
    },
    manualEntryAppliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    manualEntryAppliedAt: {
      type: Date,
      default: null,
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
    if (!this.scheduleId) {
      this.grossMinutes = 0;
    } else if (this.scheduleId) {
      const scheduling = await mongoose
        .model(AppStatic.modelConstants.SchedulingModel)
        .findById(this.scheduleId)
        .populate("shiftId");

      if (scheduling && scheduling.shiftId) {
        const shift = scheduling.shiftId;
        // Convert shift time strings to Date objects for the current day
        const today = moment(this.date).utc().toDate();
        const [startHour, startMinute] = shift.startTime.split(":").map(Number);
        const [endHour, endMinute] = shift.endTime.split(":").map(Number);

        const startTime = moment(today)
          .set({ hour: startHour, minute: startMinute, second: 0, millisecond: 0 })
          .utc()
          .toDate();

        const endTime = moment(today)
          .set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 })
          .utc()
          .toDate();

        // If end time is before start time, it means the shift goes to next day
        if (endTime < startTime) {
          endTime.setDate(endTime.getDate() + 1);
        }

        const calculatedGrossMinutes = calculateMinutes(startTime, endTime);
        this.grossMinutes = Math.max(0, calculatedGrossMinutes);
        console.log("Gross minutes:", this.grossMinutes);
      }
    }

    if (
      this.hasManualEntryAction &&
      this.manualEntryActionType === ManualEntryActionType.ABSENT
    ) {
      return;
    }

    if (
      this.hasManualEntryAction &&
      this.manualEntryActionType === ManualEntryActionType.HALF_DAY &&
      this.grossMinutes > 0
    ) {
      this.effectiveMinutes = Math.round(this.grossMinutes / 2);
      return;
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

      // Check if total minutes exceed 24 hours (1440 minutes)
      if (totalEffectiveMinutes > 1440) {
        throw new Error("Total attendance duration cannot exceed 24 hours");
      }

      this.effectiveMinutes = Math.max(0, totalEffectiveMinutes);
      if (this.effectiveMinutes == 0 && !this.hasManualEntryAction) {
        const { autoAttendanceStatus } = await getAutoAttendanceStatus(
          this.assigneeId,
          this.companyId,
          this.date
        );
        this.status = autoAttendanceStatus;
        this.autoAttendanceStatus = autoAttendanceStatus;
      }
      console.log("Total effective minutes:", this.effectiveMinutes);
    }
  } catch (error) {
    console.error("Error calculating minutes:", error);
  }
};

// Pre-save middleware to calculate minutes
dailyAttendanceSchema.pre("save", async function (next) {
  if ((this.attendanceIds?.length ?? 0) > 0 || this.scheduleId) {
    await this.calculateAndUpdateHours();
  }

  // Ensure grossMinutes is zeroed when scheduleId is removed
  if (!this.scheduleId) {
    this.grossMinutes = 0;
  }

  next();
});

// Handle grossMinutes reset when scheduleId is removed during updates
dailyAttendanceSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function (next) {
  const update = this.getUpdate() as any;

  const scheduleIdValue = update?.scheduleId ?? update?.$set?.scheduleId;

  if (scheduleIdValue === null) {
    if (update.$set) {
      update.$set.grossMinutes = 0;
    } else {
      update.grossMinutes = 0;
    }
  }

  next();
});

// Indexes for better query performance
dailyAttendanceSchema.index({ assigneeId: 1, date: 1 });
dailyAttendanceSchema.index({ companyId: 1, date: 1 });
dailyAttendanceSchema.index({ status: 1 });
dailyAttendanceSchema.index({ type: 1 });
dailyAttendanceSchema.index({ attendanceIds: 1 });

export const DailyAttendance = model<IDailyAttendance>(
  AppStatic.modelConstants.DailyAttendance,
  dailyAttendanceSchema
);
