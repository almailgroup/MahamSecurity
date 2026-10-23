import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { SalaryStatus } from "../utils/enum";

interface BankDetails {
  accountNumber: string;
  accountHolderName: string;
  bankName: string;
  swiftCode: string;
}

export interface ISalary extends Document {
  assigneeId: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  transactionId: string;
  month: number;
  year: number;
  basicWage: number;
  grossWage: number;
  netWage: number;
  totalAttendanceDays: number;
  totalWorkingDays: number;
  totalPresentDays: number;
  totalHolidays: number;
  totalGrossMinutes: number;
  totalEffectiveMinutes: number;
  perDayWage: number;
  presentDaysWage: number;
  hourlyWage: number;
  overTimeWage: number;
  overtimeMinutes: number;
  isOvertimeUpdated: boolean;
  overtimeAmount: number;
  leaveDeductions: number;
  absentDeductions: number;
  penaltyDeductions: number;
  bankDetails: BankDetails;
  bonus: number;
  bonusNote?: string;
  taxAmount: number;
  finalSalary: number;
  status: SalaryStatus; // 0: Pending, 1: Released
  releasedAt?: Date;
  releasedBy?: mongoose.Types.ObjectId;
  isSalaryGiven: boolean;
  isEmailSent: boolean;
  notes?: string;
  isDeleted: number;
  isBonusUpdate: boolean;
  isPenaltyUpdate: boolean;
  isLeaveUpdate: boolean;
  isAttendanceUpdate: boolean;
  isSalaryUpdate: boolean;
  isUpdateOnce: number;
  lastUpdatedDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const BankDetailsSchema = new Schema<BankDetails>({
  accountNumber: {
    type: String,
  },
  accountHolderName: {
    type: String,
  },
  bankName: {
    type: String,
  },
  swiftCode: {
    type: String,
  },
});

const roundTo2 = (val: number) => Number(val.toFixed(2));

const salarySchema = new Schema(
  {
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    transactionId: {
      type: String,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    basicWage: {
      type: Number,
      required: true,
      set: roundTo2,
      default: 0,
    },
    grossWage: {
      type: Number,
      required: true,
      set: roundTo2,
      default: 0,
    },
    netWage: {
      type: Number,
      required: true,
      set: roundTo2,
      default: 0,
    },
    totalWorkingDays: {
      type: Number,
      required: true,
      default: 0,
    },
    totalAttendanceDays: {
      type: Number,
      default: 0,
    },
    totalPresentDays: {
      type: Number,
      required: true,
      default: 0,
    },
    totalHolidays: {
      type: Number,
      required: true,
      default: 0,
    },
    totalGrossMinutes: {
      type: Number,
      required: true,
      default: 0,
    },
    totalEffectiveMinutes: {
      type: Number,
      required: true,
      default: 0,
    },
    perDayWage: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    presentDaysWage: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    hourlyWage: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    overTimeWage: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    overtimeMinutes: {
      type: Number,
      required: true,
      default: 0,
    },
    isOvertimeUpdated: {
      type: Boolean,
      required: false,
      default: false,
    },
    overtimeAmount: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    leaveDeductions: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    absentDeductions: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    penaltyDeductions: {
      type: Number,
      required: true,
      default: 0,
      set: roundTo2,
    },
    taxAmount: {
      type: Number,
      default: 0,
      set: roundTo2,
    },
    bankDetails: {
      type: BankDetailsSchema,
    },
    bonus: {
      type: Number,
      default: 0,
      set: roundTo2,
    },
    bonusNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },
    finalSalary: {
      type: Number,
      required: true,
      set: roundTo2,
      default: 0,
    },
    status: {
      type: Number,
      required: true,
      default: SalaryStatus.PENDING,
    },
    releasedAt: {
      type: Date,
    },
    releasedBy: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    isSalaryGiven: {
      type: Boolean,
      required: true,
      default: false,
    },
    isEmailSent: {
      type: Boolean,
      required: true,
      default: false,
    },
    isBonusUpdate: {
      type: Boolean,
      required: false,
      default: false,
    },
    isPenaltyUpdate: {
      type: Boolean,
      required: false,
      default: false,
    },
    isLeaveUpdate: {
      type: Boolean,
      required: false,
      default: false,
    },
    isAttendanceUpdate: {
      type: Boolean,
      required: false,
      default: false,
    },
    isSalaryUpdate: {
      type: Boolean,
      required: false,
      default: false,
    },
    isUpdateOnce: {
      type: Boolean,
      required: false,
      default: true,
    },
    lastUpdatedDate: {
      type: Date,
      default: Date.now(),
    },
    notes: {
      type: String,
    },
    isDeleted: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Create compound index for assigneeId, company, month, year
salarySchema.index(
  { assigneeId: 1, company: 1, month: 1, year: 1 },
  { unique: true, name: "unique_assigneeId_company_month_year" }
);

export const Salary = mongoose.model<ISalary>(AppStatic.modelConstants.SalaryModel, salarySchema);
