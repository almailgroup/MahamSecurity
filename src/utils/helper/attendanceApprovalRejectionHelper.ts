import moment from "moment-timezone";
import mongoose from "mongoose";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { Salary } from "../../models/salaryModel";
import {
  AttendanceRejectionActionType,
  DailyAttendanceStatus,
  DailyAttendanceType,
  SalaryStatus,
} from "../enum";
import {
  createDailyAttendanceIfNotExists,
  markDailyAttendanceAbsentForDate,
} from "./dailyAttendanceHelper";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
  computeMonthlyNetPay,
  getMonthlyAttendanceSummaryData,
  perDayWageFromNetWage,
} from "./payrollHelper";
import { recordDailyAttendanceRejectionAction } from "./dailyAttendanceApprovalActionHelper";
import {
  assertPenaltyAmountWithinSalaryLimit,
  getPenaltySalaryLimit,
} from "./penaltySalaryLimitHelper";

export type RejectionActionInput = {
  actionType: AttendanceRejectionActionType;
  penaltyAmount?: number;
  penaltyOptionId?: string | mongoose.Types.ObjectId | null;
};

export async function getGuardPerDayWage(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date
): Promise<number> {
  const limit = await getPenaltySalaryLimit(guardId, companyId, refDate);
  if (limit.hasSalary && limit.monthlySalary > 0) {
    return perDayWageFromNetWage(limit.monthlySalary, limit.daysInMonth);
  }

  const month = moment(refDate).month() + 1;
  const year = moment(refDate).year();

  const summaryData = await getMonthlyAttendanceSummaryData(
    String(companyId),
    String(guardId),
    month,
    year
  );

  const perDayWage = summaryData?.payrollSummary?.perDayWage;
  if (perDayWage && perDayWage > 0) {
    return Number(perDayWage);
  }

  const payrollSetting = await PayrollSetting.findOne({
    assigneeId: guardId,
    company: companyId,
  })
    .select("netWage")
    .lean();

  const daysInMonth = moment(refDate).daysInMonth() || 1;
  return perDayWageFromNetWage(payrollSetting?.netWage ?? 0, daysInMonth);
}

export async function applyHalfDayLeaveRejection(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  startOfDay: Date,
  endOfDay: Date,
  schedulingId: string | mongoose.Types.ObjectId | null | undefined,
  attendanceId: string | mongoose.Types.ObjectId | null | undefined
) {
  const notes = "Half Day Leave";

  let dailyAttendance = await DailyAttendance.findOne({
    assigneeId: guardId,
    companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });

  if (!dailyAttendance) {
    dailyAttendance = await createDailyAttendanceIfNotExists({
      guardId: String(guardId),
      companyId,
      date: startOfDay,
      status: DailyAttendanceStatus.PRESENT,
      scheduleId: schedulingId ? String(schedulingId) : null,
      attendanceId: attendanceId ? String(attendanceId) : undefined,
    });
  }

  if (!dailyAttendance) {
    throw new Error("attendance.Daily_attendance_not_found");
  }

  if (schedulingId) {
    dailyAttendance.scheduleId = new mongoose.Types.ObjectId(String(schedulingId));
  }

  if (attendanceId) {
    const attendanceObjectId = new mongoose.Types.ObjectId(String(attendanceId));
    if (!dailyAttendance.attendanceIds.some((id) => String(id) === String(attendanceObjectId))) {
      dailyAttendance.attendanceIds.push(attendanceObjectId);
    }
  }

  dailyAttendance.status = DailyAttendanceStatus.PRESENT;
  dailyAttendance.type = DailyAttendanceType.MANUAL;
  dailyAttendance.notes = notes;

  // Recalculate gross from shift schedule (needs scheduleId + attendanceIds set above)
  await dailyAttendance.calculateAndUpdateHours();

  const effectiveMinutes =
    dailyAttendance.grossMinutes > 0
      ? Math.round(dailyAttendance.grossMinutes / 2)
      : dailyAttendance.effectiveMinutes;

  // updateOne avoids pre-save hook recalculating effective from full attendance (which would undo half-day)
  await DailyAttendance.updateOne(
    { _id: dailyAttendance._id },
    {
      $set: {
        scheduleId: dailyAttendance.scheduleId,
        attendanceIds: dailyAttendance.attendanceIds,
        status: DailyAttendanceStatus.PRESENT,
        type: DailyAttendanceType.MANUAL,
        notes,
        grossMinutes: dailyAttendance.grossMinutes,
        effectiveMinutes,
      },
    }
  );

  return DailyAttendance.findById(dailyAttendance._id);
}

export async function removePenaltyFromSalary(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date,
  penaltyAmount: number
) {
  if (!penaltyAmount || penaltyAmount <= 0) {
    return null;
  }

  const month = moment(refDate).month() + 1;
  const year = moment(refDate).year();

  const salary = await Salary.findOne({
    assigneeId: guardId,
    company: companyId,
    month,
    year,
    isDeleted: 0,
  });

  if (!salary || salary.isSalaryGiven) {
    throw new Error("attendance.Cannot_apply_penalty_salary_released");
  }

  salary.penaltyDeductions = Number(
    Math.max(0, (salary.penaltyDeductions ?? 0) - penaltyAmount).toFixed(2)
  );
  salary.finalSalary = computeMonthlyNetPay({
    presentDaysWage: salary.presentDaysWage,
    overtimeAmount: salary.overtimeAmount,
    bonus: salary.bonus,
    leaveDeductions: salary.leaveDeductions,
    absentDeductions: salary.absentDeductions,
    penaltyDeductions: salary.penaltyDeductions,
    // taxAmount: salary.taxAmount,
  });
  salary.taxAmount = 0;
  await salary.save();
  return salary;
}

export async function applyPenaltyDeductionToSalary(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date,
  penaltyAmount: number
) {
  if (!penaltyAmount || penaltyAmount <= 0) {
    return null;
  }

  const month = moment(refDate).month() + 1;
  const year = moment(refDate).year();

  let salary = await Salary.findOne({
    assigneeId: guardId,
    company: companyId,
    month,
    year,
    isDeleted: 0,
  });

  if (salary?.isSalaryGiven) {
    throw new Error("attendance.Cannot_apply_penalty_salary_released");
  }

  if (!salary) {
    const payrollSetting = await PayrollSetting.findOne({
      assigneeId: guardId,
      company: companyId,
    }).lean();

    salary = await Salary.create({
      assigneeId: guardId,
      company: companyId,
      month,
      year,
      basicWage: payrollSetting?.basicWage ?? 0,
      grossWage: payrollSetting?.grossWage ?? 0,
      netWage: payrollSetting?.netWage ?? 0,
      hourlyWage: 0,
      overTimeWage: 1,
      penaltyDeductions: penaltyAmount,
      finalSalary: 0,
      status: SalaryStatus.PENDING,
      isSalaryGiven: false,
    });
    return salary;
  }

  salary.penaltyDeductions = Number(((salary.penaltyDeductions ?? 0) + penaltyAmount).toFixed(2));
  salary.finalSalary = computeMonthlyNetPay({
    presentDaysWage: salary.presentDaysWage,
    overtimeAmount: salary.overtimeAmount,
    bonus: salary.bonus,
    leaveDeductions: salary.leaveDeductions,
    absentDeductions: salary.absentDeductions,
    penaltyDeductions: salary.penaltyDeductions,
    // taxAmount: salary.taxAmount,
  });
  salary.taxAmount = 0;
  await salary.save();
  return salary;
}

export async function resolveRejectionPenaltyAmount(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date,
  input: RejectionActionInput
): Promise<number> {
  if (input.actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    return Number(input.penaltyAmount ?? 0);
  }

  if (input.actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
    const perDayWage = await getGuardPerDayWage(guardId, companyId, refDate);
    return perDayWage > 0 ? Number((perDayWage / 2).toFixed(2)) : 0;
  }

  return 0;
}

export async function applyAttendanceRejectionAction(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  schedulingId?: string | mongoose.Types.ObjectId | null;
  attendanceId?: string | mongoose.Types.ObjectId | null;
  refDate: Date;
  input: RejectionActionInput;
}) {
  const {
    guardId,
    companyId,
    startOfDay,
    endOfDay,
    schedulingId,
    attendanceId,
    refDate,
    input,
  } = params;

  let dailyAttendance = null;

  switch (input.actionType) {
    case AttendanceRejectionActionType.FULL_DAY_ABSENT:
      dailyAttendance = await markDailyAttendanceAbsentForDate(
        guardId,
        companyId,
        startOfDay,
        endOfDay,
        schedulingId
      );
      break;

    case AttendanceRejectionActionType.HALF_DAY_LEAVE:
      dailyAttendance = await applyHalfDayLeaveRejection(
        guardId,
        companyId,
        startOfDay,
        endOfDay,
        schedulingId,
        attendanceId
      );
      break;

    case AttendanceRejectionActionType.PENALTY_DEDUCTION:
      dailyAttendance = await markDailyAttendanceAbsentForDate(
        guardId,
        companyId,
        startOfDay,
        endOfDay,
        schedulingId
      );
      break;

    default:
      throw new Error("attendance.Invalid_rejection_action_type");
  }

  const penaltyAmount = await resolveRejectionPenaltyAmount(
    guardId,
    companyId,
    refDate,
    input
  );

  if (
    input.actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION &&
    penaltyAmount > 0
  ) {
    await assertPenaltyAmountWithinSalaryLimit(
      guardId,
      companyId,
      refDate,
      penaltyAmount
    );
  }

  const salary =
    penaltyAmount > 0
      ? await applyPenaltyDeductionToSalary(guardId, companyId, refDate, penaltyAmount)
      : null;

  await recordDailyAttendanceRejectionAction({
    guardId,
    companyId,
    startOfDay,
    endOfDay,
    schedulingId,
    attendanceId,
    rejectionActionType: input.actionType,
    dailyAttendance,
  });

  return { dailyAttendance, salary, penaltyAmount };
}
