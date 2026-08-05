import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { PayrollHistory } from "../../models/payrollHistoryModel";
import { PENALTY_AMOUNT_MAX } from "../constants/penaltyAmountConstants";

export type PenaltySalaryLimit = {
  hasSalary: boolean;
  monthlySalary: number;
  daysInMonth: number;
  maxPenaltyAmount: number;
};

/**
 * Resolve netWage active on the penalty date (same rules as new payroll):
 * - If current PayrollSetting.effectedDate is on/before refDate → use current netWage
 * - If current setting is still in the future → use latest PayrollHistory with
 *   effectedDate on/before refDate
 * - If no history row → fall back to current setting
 *
 * Example (current setting = Oct 53000):
 *   July penalty → 50000, Aug → 51000, Sep → 52000, Oct+ → 53000
 */
async function resolveActiveNetWage(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date
): Promise<{ hasSetting: boolean; netWage: number }> {
  const currentSetting = await PayrollSetting.findOne({
    guard: guardId,
    company: companyId,
  })
    .select("netWage effectedDate")
    .lean();

  if (!currentSetting) {
    return { hasSetting: false, netWage: 0 };
  }

  const comparisonDate = moment(refDate).endOf("day").toDate();
  const effectedDate = currentSetting.effectedDate
    ? new Date(currentSetting.effectedDate)
    : new Date(0);

  let netWage = Number(currentSetting.netWage ?? 0);

  if (effectedDate > comparisonDate) {
    const historyRecord = await PayrollHistory.findOne({
      guard: guardId,
      company: companyId,
      effectedDate: { $lte: comparisonDate },
    })
      .select("netWage")
      .sort({ effectedDate: -1, _id: -1 })
      .lean();

    if (historyRecord) {
      netWage = Number(historyRecord.netWage ?? 0);
    }
  }

  return { hasSetting: true, netWage };
}

/**
 * One-day salary = salary active on penalty date / days in that month.
 * Used as the max allowed penalty amount.
 */
export async function getPenaltySalaryLimit(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date
): Promise<PenaltySalaryLimit> {
  const { hasSetting, netWage: monthlySalary } = await resolveActiveNetWage(
    guardId,
    companyId,
    refDate
  );

  const daysInMonth = moment(refDate).daysInMonth() || 1;
  const hasSalary = hasSetting && monthlySalary > 0;
  const oneDaySalary = hasSalary
    ? Number((monthlySalary / daysInMonth).toFixed(2))
    : 0;

  return {
    hasSalary,
    monthlySalary: hasSalary ? monthlySalary : 0,
    daysInMonth,
    maxPenaltyAmount: hasSalary
      ? Math.min(oneDaySalary, PENALTY_AMOUNT_MAX)
      : 0,
  };
}

export async function assertPenaltyAmountWithinSalaryLimit(
  guardId: string | mongoose.Types.ObjectId,
  companyId: string | mongoose.Types.ObjectId,
  refDate: Date,
  penaltyAmount: number
): Promise<PenaltySalaryLimit> {
  const limit = await getPenaltySalaryLimit(guardId, companyId, refDate);

  if (!limit.hasSalary || limit.maxPenaltyAmount <= 0) {
    const err = new Error("penalty.salary_required");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  if (penaltyAmount > limit.maxPenaltyAmount) {
    const err = new Error("penalty.amount_exceeds_daily_salary");
    (err as any).statusCode = StatusCodes.BAD_REQUEST;
    throw err;
  }

  return limit;
}
