import { Request } from "express";
import moment from "moment-timezone";
import { APP_CURRENCY_SYMBOL, formatAppCurrency } from "../constants/currencyConstants";
import { localizeExportDigits } from "./attendanceExportHelper";
import {
  getExportT,
  isRtlLanguage,
  resolveExportLanguage,
} from "./exportLanguageHelper";

export type PayslipPdfLabels = {
  documentTitle: string;
  payslip: string;
  empNumber: string;
  dateJoined: string;
  guardType: string;
  email: string;
  mobileNumber: string;
  accountHolder: string;
  bankName: string;
  bankSwiftCode: string;
  accountNo: string;
  salaryDetails: string;
  actualPayableDays: string;
  totalWorkingDays: string;
  holidays: string;
  earnings: string;
  basicWage: string;
  grossWage: string;
  netWage: string;
  presentDaysWage: string;
  overtimeAmount: string;
  bonus: string;
  bonusNote: string;
  penalty: string;
  unpaidLeaveCut: string;
  payableSalary: string;
  salaryInWords: string;
  note: string;
  amountsInCurrency: string;
  computerGenerated: string;
  na: string;
  currency: string;
};

const dig = (value: string | number | null | undefined, lng: string): string =>
  localizeExportDigits(value ?? 0, lng);

/** Attach localized labels + safe date/month formatting for salary.ejs PDF. */
export const preparePayslipPdfI18n = (
  req: Request,
  result: Record<string, any>,
  month: number,
  year: number
): void => {
  const lng = resolveExportLanguage(req);
  const t = getExportT(req, lng);

  const monthName = moment({ month: month - 1 }).locale(lng).format("MMMM");
  // Latin uppercase only — toUpperCase() mangles Indic scripts.
  result.salaryMonth = lng === "en" ? monthName.toUpperCase() : monthName;
  result.salaryYear = dig(year, lng);

  // Always format the calendar date in English first, then map digits.
  // Moment's ta/ne locales can produce unreadable date strings.
  const joinRaw = result?.guard?.guardDetails?.joinDate;
  result.guardJoinDate = joinRaw
    ? dig(moment(joinRaw).locale("en").format("DD-MM-YYYY"), lng)
    : t("salary.pdf.na");

  result.lng = lng;
  result.isRtl = isRtlLanguage(lng);
  result.currencySymbol = APP_CURRENCY_SYMBOL;

  const labels: PayslipPdfLabels = {
    documentTitle: t("salary.pdf.document_title"),
    payslip: t("salary.pdf.payslip"),
    empNumber: t("salary.pdf.emp_number"),
    dateJoined: t("salary.pdf.date_joined"),
    guardType: t("salary.pdf.guard_type"),
    email: t("salary.pdf.email"),
    mobileNumber: t("salary.pdf.mobile_number"),
    accountHolder: t("salary.pdf.account_holder"),
    bankName: t("salary.pdf.bank_name"),
    bankSwiftCode: t("salary.pdf.bank_swift_code"),
    accountNo: t("salary.pdf.account_no"),
    salaryDetails: t("salary.pdf.salary_details"),
    actualPayableDays: t("salary.pdf.actual_payable_days"),
    totalWorkingDays: t("salary.pdf.total_working_days"),
    holidays: t("salary.pdf.holidays"),
    earnings: t("salary.pdf.earnings"),
    basicWage: t("salary.pdf.basic_wage"),
    grossWage: t("salary.pdf.gross_wage"),
    netWage: t("salary.pdf.net_wage"),
    presentDaysWage: t("salary.pdf.present_days_wage"),
    overtimeAmount: t("salary.pdf.overtime_amount"),
    bonus: t("salary.pdf.bonus"),
    bonusNote: t("salary.pdf.bonus_note"),
    penalty: t("salary.pdf.penalty"),
    unpaidLeaveCut: t("salary.pdf.unpaid_leave_cut"),
    payableSalary: t("salary.pdf.payable_salary"),
    salaryInWords: t("salary.pdf.salary_in_words"),
    note: t("salary.pdf.note"),
    amountsInCurrency: t("salary.pdf.amounts_in_currency"),
    computerGenerated: t("salary.pdf.computer_generated"),
    na: t("salary.pdf.na"),
    currency: APP_CURRENCY_SYMBOL,
  };
  result.labels = labels;

  // Localized display helpers for amounts / counts used in the template.
  result.pdf = {
    totalPresentDays: dig(result.summary?.totalPresentDays ?? 0, lng),
    totalWorkingDays: dig(result.summary?.totalWorkingDays ?? 0, lng),
    totalHolidays: dig(result.summary?.totalHolidays ?? 0, lng),
    basicWage: formatAppCurrency(dig(result.payrollSetting?.basicWage ?? 0, lng)),
    grossWage: formatAppCurrency(dig(result.payrollSetting?.grossWage ?? 0, lng)),
    netWage: formatAppCurrency(dig(result.payrollSetting?.netWage ?? 0, lng)),
    presentDaysWage: formatAppCurrency(
      dig(result.payrollSummary?.presentDaysWage ?? 0, lng)
    ),
    overTimeAmount: formatAppCurrency(
      dig(result.payrollSummary?.overTimeAmount ?? 0, lng)
    ),
    bonus: formatAppCurrency(dig(result.bonus ?? 0, lng)),
    penaltyDeductions: formatAppCurrency(
      dig(result.payrollSummary?.penaltyDeductions ?? 0, lng)
    ),
    unpaidLeaveCut: formatAppCurrency(
      dig(
        result.payrollSummary?.unpaidLeaveCut ??
          result.payrollSummary?.leaveDeductions ??
          0,
        lng
      )
    ),
    netSalary: formatAppCurrency(dig(result.payrollSummary?.netSalary ?? 0, lng)),
  };
};
