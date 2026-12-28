/**
 * The forms' checks, with the server's own limits (backend/src/utils/validations/leave, companyLeavePolicy,
 * payroll and penalty validators, and the controllers' rules). Messages are dictionary keys.
 */
import { z } from "zod";

import { firstOfLastMonth } from "./model";

export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const YMD = /^\d{4}-\d{2}-\d{2}$/;
export const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
/** KWD with up to 3 decimals (the server stores and rounds to 2: Backend changes needed). */
export const MONEY = /^\d{1,7}(\.\d{1,3})?$/;
export const BONUS = /^\d{1,5}(\.\d{1,3})?$/;

export const LEAVE_REASON_MIN = 2;
export const LEAVE_REASON_MAX = 300;
export const REFUSE_REASON_MIN = 2;
export const REFUSE_REASON_MAX = 500;
export const POLICY_NAME_MAX = 50;
export const POLICY_NAME = /^[\p{L}\p{M}0-9]+( [\p{L}\p{M}0-9]+)*$/u;
export const LEAVE_CODE = /^[A-Z]{1,10}$/;
export const DAYS_MAX = 365;
export const LEAVE_TYPES_MAX = 20;
export const NOTICE_RULES_MAX = 10;
export const BANK_ACCOUNT = /^\d{9,18}$/;
/** PERSON_NAME_PATTERN of the server: letters (any language), spaces and hyphens, not starting with a hyphen. */
export const PERSON_NAME = /^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;
export const BONUS_NOTE_MAX = 200;
export const COMMENTS_MAX = 500;
export const TASK_COMMENTS_MIN = 5;
/** The server's revoke check: at least one letter, in any language (d4b303e). */
export const ANY_LETTER = /\p{L}/u;

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const money = (value: string) => Number(value.trim());

/** YYYY-MM-DD `months` months from `day` (the last day of the month when it is shorter). */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const index = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  const last = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(Math.min(date, last)).padStart(2, "0")}`;
}

/** Every day from `from` to `to` (YYYY-MM-DD). */
export function daysFrom(from: string, to: string): string[] {
  const out: string[] = [];
  let at = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  while (at <= end && out.length < 400) {
    out.push(new Date(at).toISOString().slice(0, 10));
    at += 86_400_000;
  }
  return out;
}

/* Leave ---------------------------------------------------------------------------------------- */

export const leaveRefuseSchema = z.object({
  rejectionReason: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(REFUSE_REASON_MIN, "pay.errors.reasonShort").max(REFUSE_REASON_MAX, "pay.errors.reasonLong")),
});
export type LeaveRefuseValues = z.infer<typeof leaveRefuseSchema>;

/**
 * File or change leave for someone (POST /leave/apply-leave). The company may file from one month
 * back to three months ahead (leaveController.ts); half days are for one-day leave.
 */
export function leaveFormSchema(today: string, editing: boolean) {
  const earliest = addMonths(today, -1);
  const latest = addMonths(today, 3);
  return z
    .object({
      assigneeId: editing ? z.string().optional() : z.string().regex(OBJECT_ID, "pay.errors.choosePerson"),
      companyLeaveTypeId: z.string().regex(OBJECT_ID, "pay.errors.chooseLeaveType"),
      from: z.string().regex(YMD, "pay.errors.chooseFrom"),
      to: z.string().regex(YMD, "pay.errors.chooseTo"),
      duration: z.enum(["3", "1", "2"], { message: "pay.errors.chooseDuration" }),
      reason: z
        .string()
        .transform((value) => value.trim())
        .pipe(z.string().min(LEAVE_REASON_MIN, "pay.errors.leaveReasonShort").max(LEAVE_REASON_MAX, "pay.errors.leaveReasonLong")),
    })
    .superRefine((values, ctx) => {
      if (YMD.test(values.from) && !editing && (values.from < earliest || values.from > latest)) {
        ctx.addIssue({ code: "custom", path: ["from"], message: "pay.errors.leaveWindow" });
      }
      if (YMD.test(values.from) && YMD.test(values.to)) {
        if (values.to < values.from) ctx.addIssue({ code: "custom", path: ["to"], message: "pay.errors.toBeforeFrom" });
        else if (!editing && values.to > latest) ctx.addIssue({ code: "custom", path: ["to"], message: "pay.errors.leaveWindow" });
        else if (daysFrom(values.from, values.to).length > 92) ctx.addIssue({ code: "custom", path: ["to"], message: "pay.errors.leaveTooLong" });
        if (values.duration !== "3" && values.from !== values.to) ctx.addIssue({ code: "custom", path: ["duration"], message: "pay.errors.halfDayOneDay" });
      }
    });
}
export type LeaveFormValues = z.infer<ReturnType<typeof leaveFormSchema>>;

/* Leave policies ------------------------------------------------------------------------------- */

/** The form's shape: how many leave types, and how many notice rules each has. */
export type PolicyShape = { notice: number[] };

const intIn = (min: number, max: number, message: `pay.errors.${string}`) =>
  z.string().refine((value) => /^\d{1,4}$/.test(value.trim()) && Number(value) >= min && Number(value) <= max, message);

/**
 * POST /company-leave-policy/company-add-leave-policy (companyLeavePolicyValidator). Fields are flat
 * (`t0Name`, `t0n1Days` …) so the FormCheck can show each one's message.
 */
export function leavePolicySchema(shape: PolicyShape) {
  const fields: Record<string, z.ZodType> = {
    policyName: z
      .string()
      .transform((value) => value.trim().replace(/\s+/g, " "))
      .pipe(z.string().min(2, "pay.errors.policyNameShort").max(POLICY_NAME_MAX, "pay.errors.policyNameLong").regex(POLICY_NAME, "pay.errors.policyNameChars")),
    leaveYearType: z.enum(["1", "2", "3"], { message: "pay.errors.chooseYearType" }),
    applicableFor: z.enum(["1", "2", "3"], { message: "pay.errors.chooseApplicableFor" }),
    financialYearStart: z.string().optional(),
  };
  shape.notice.forEach((rules, index) => {
    const at = `t${index}`;
    fields[`${at}Name`] = z
      .string()
      .transform((value) => value.trim().replace(/\s+/g, " "))
      .pipe(z.string().min(1, "pay.errors.typeNameRequired").max(POLICY_NAME_MAX, "pay.errors.typeNameLong").regex(POLICY_NAME, "pay.errors.policyNameChars"));
    fields[`${at}Code`] = z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().regex(LEAVE_CODE, "pay.errors.typeCode"));
    fields[`${at}Paid`] = z.enum(["1", "0"], { message: "pay.errors.choosePaid" });
    fields[`${at}Eligible`] = intIn(0, 3650, "pay.errors.eligibleDays");
    fields[`${at}Days`] = intIn(1, DAYS_MAX, "pay.errors.daysPerYear");
    fields[`${at}Carry`] = intIn(0, DAYS_MAX, "pay.errors.carryDays");
    fields[`${at}Medical`] = z.boolean();
    fields[`${at}Notice`] = z.boolean();
    for (let rule = 0; rule < rules; rule += 1) {
      fields[`${at}n${rule}Days`] = z.string().refine((value) => /^\d{1,3}(\.\d)?$/.test(value.trim()) && Number(value) >= 0.5, "pay.errors.noticeLeaveDays");
      fields[`${at}n${rule}Before`] = intIn(1, DAYS_MAX, "pay.errors.noticeBeforeDays");
    }
  });
  return z
    .object(fields)
    .superRefine((raw, ctx) => {
      const values = raw as Record<string, unknown>;
      if (values.leaveYearType === "2" && !YMD.test(trimmed(values.financialYearStart))) {
        ctx.addIssue({ code: "custom", path: ["financialYearStart"], message: "pay.errors.financialYearStart" });
      }
      const names = new Set<string>();
      const codes = new Set<string>();
      shape.notice.forEach((rules, index) => {
        const at = `t${index}`;
        const name = trimmed(values[`${at}Name`]).toLowerCase();
        const code = trimmed(values[`${at}Code`]);
        if (name && names.has(name)) ctx.addIssue({ code: "custom", path: [`${at}Name`], message: "pay.errors.typeNameTaken" });
        if (code && codes.has(code)) ctx.addIssue({ code: "custom", path: [`${at}Code`], message: "pay.errors.typeCodeTaken" });
        names.add(name);
        codes.add(code);
        const days = Number(values[`${at}Days`]);
        if (Number(values[`${at}Carry`]) > days) ctx.addIssue({ code: "custom", path: [`${at}Carry`], message: "pay.errors.carryMoreThanDays" });
        if (values[`${at}Notice`] === true && rules === 0) ctx.addIssue({ code: "custom", path: [`${at}Notice`], message: "pay.errors.noticeRuleNeeded" });
        const seen = new Set<number>();
        for (let rule = 0; rule < rules; rule += 1) {
          const leaveDays = Number(values[`${at}n${rule}Days`]);
          if (seen.has(leaveDays)) ctx.addIssue({ code: "custom", path: [`${at}n${rule}Days`], message: "pay.errors.noticeRuleTwice" });
          seen.add(leaveDays);
        }
      });
    });
}

/** The policy body the server takes, from the checked flat values. */
export function policyBody(values: Record<string, unknown>, shape: PolicyShape) {
  return {
    policyName: trimmed(values.policyName),
    leaveYearType: Number(values.leaveYearType),
    applicableFor: Number(values.applicableFor),
    ...(values.leaveYearType === "2" ? { financialYearStart: trimmed(values.financialYearStart) } : {}),
    leaveTypes: shape.notice.map((rules, index) => {
      const at = `t${index}`;
      const notice = values[`${at}Notice`] === true;
      return {
        leaveName: trimmed(values[`${at}Name`]),
        leaveCode: trimmed(values[`${at}Code`]),
        leaveType: Number(values[`${at}Paid`]),
        eligibleAfterDays: Number(values[`${at}Eligible`]),
        numberOfDaysPerYear: Number(values[`${at}Days`]),
        carryForwardDays: Number(values[`${at}Carry`]),
        medicalDocumentRequired: values[`${at}Medical`] === true,
        advanceNoticeRequired: notice,
        advanceNoticeDays: notice
          ? Array.from({ length: rules }, (_, rule) => ({ leaveDays: Number(values[`${at}n${rule}Days`]), applyBeforeDays: Number(values[`${at}n${rule}Before`]) }))
          : [],
      };
    }),
  };
}

/* Payroll -------------------------------------------------------------------------------------- */

const moneyField = (message: `pay.errors.${string}`) => z.string().refine((value) => MONEY.test(value.trim()), message);
const optionalText = (min: number, max: number, message: `pay.errors.${string}`, test?: RegExp) =>
  z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value === "" || (value.length >= min && value.length <= max && (!test || test.test(value))), message);

/**
 * PUT /payroll/payroll-setting/update (updatePayrollSettingValidator): this route takes 9–18 digit
 * account numbers; the month run's bank form takes 16–30 (Backend changes needed). Empty bank fields
 * keep what is stored.
 */
export function wageSchema(minMonth: string) {
  return z
    .object({
      basicWage: moneyField("pay.errors.money"),
      grossWage: moneyField("pay.errors.money"),
      netWage: moneyField("pay.errors.money"),
      effectedDate: z.string().regex(YM, "pay.errors.chooseMonth"),
      accountNumber: optionalText(9, 18, "pay.errors.accountNumber", BANK_ACCOUNT),
      accountHolderName: optionalText(2, 55, "pay.errors.holderName", PERSON_NAME),
      bankName: optionalText(2, 55, "pay.errors.bankName"),
      swiftCode: optionalText(8, 16, "pay.errors.swift"),
    })
    .superRefine((values, ctx) => {
      if (minMonth && YM.test(values.effectedDate) && values.effectedDate < minMonth) {
        ctx.addIssue({ code: "custom", path: ["effectedDate"], message: "pay.errors.monthTooEarly" });
      }
    });
}
export type WageValues = z.infer<ReturnType<typeof wageSchema>>;
export const wageBody = (values: WageValues) => ({
  basicWage: money(values.basicWage),
  grossWage: money(values.grossWage),
  netWage: money(values.netWage),
  effectedDate: values.effectedDate,
  bankDetails: { accountNumber: values.accountNumber, accountHolderName: values.accountHolderName, bankName: values.bankName, swiftCode: values.swiftCode },
});

/** POST /payroll/update-overtime-bonus (updateOvertimeBonusValidator): the note is needed when there is a bonus. */
export const bonusSchema = z
  .object({
    bonus: z.string().refine((value) => BONUS.test(value.trim()), "pay.errors.bonus"),
    bonusNote: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().max(BONUS_NOTE_MAX, "pay.errors.bonusNoteLong")),
  })
  .superRefine((values, ctx) => {
    if (BONUS.test(values.bonus.trim()) && money(values.bonus) > 0 && values.bonusNote.length < 2) {
      ctx.addIssue({ code: "custom", path: ["bonusNote"], message: "pay.errors.bonusNoteNeeded" });
    }
  });
export type BonusValues = z.infer<typeof bonusSchema>;

/** POST /payroll/incomplete-task-penalties/decide: per task apply (amount > 0, comments 5–500) or skip. */
export function taskDecisionSchema(ids: readonly string[]) {
  const fields: Record<string, z.ZodType> = {};
  for (const id of ids) {
    fields[`d_${id}`] = z.enum(["apply", "skip"], { message: "pay.errors.chooseDecision" });
    fields[`a_${id}`] = z.string().optional();
    fields[`c_${id}`] = z.string().optional();
  }
  return z.object(fields).superRefine((raw, ctx) => {
    const values = raw as Record<string, unknown>;
    for (const id of ids) {
      if (values[`d_${id}`] !== "apply") continue;
      const amount = trimmed(values[`a_${id}`]);
      if (!MONEY.test(amount) || Number(amount) <= 0) ctx.addIssue({ code: "custom", path: [`a_${id}`], message: "pay.errors.amountPositive" });
      const comments = trimmed(values[`c_${id}`]);
      if (comments.length < TASK_COMMENTS_MIN || comments.length > COMMENTS_MAX) ctx.addIssue({ code: "custom", path: [`c_${id}`], message: "pay.errors.taskComments" });
    }
  });
}

/* Penalties ------------------------------------------------------------------------------------ */

/**
 * POST /penalties (createPenaltyValidator and the controller): a date from the 1st of last month to
 * today in the company zone, an amount above 0 and within the monthly salary, and comments of at
 * least 5 characters for the "Others" option.
 */
export function penaltySchema(today: string, otherOptions: readonly string[]) {
  const earliest = firstOfLastMonth(today);
  return z
    .object({
      guardId: z.string().regex(OBJECT_ID, "pay.errors.choosePerson"),
      penaltyOptionId: z.string().regex(OBJECT_ID, "pay.errors.chooseOption"),
      penaltyAmount: z.string().refine((value) => MONEY.test(value.trim()) && Number(value) > 0, "pay.errors.amountPositive"),
      date: z.string().regex(YMD, "pay.errors.chooseDate"),
      comments: z
        .string()
        .transform((value) => value.trim())
        .pipe(z.string().max(COMMENTS_MAX, "pay.errors.commentsLong")),
    })
    .superRefine((values, ctx) => {
      if (YMD.test(values.date) && (values.date > today || values.date < earliest)) ctx.addIssue({ code: "custom", path: ["date"], message: "pay.errors.penaltyDate" });
      if (otherOptions.includes(values.penaltyOptionId) && values.comments.length < 5) ctx.addIssue({ code: "custom", path: ["comments"], message: "pay.errors.commentsOther" });
    });
}
export type PenaltyValues = z.infer<ReturnType<typeof penaltySchema>>;

/** "Others" options need comments (the server's isOtherPenaltyOptionTitle, on the English title). */
export const isOtherOption = (englishTitle: string) => /^others?$/i.test(englishTitle.trim());

/** PATCH /penalties/:id/review: an amount above 0 to approve, a reason to refuse. */
export const penaltyReviewSchema = z
  .object({
    decision: z.enum(["approve", "refuse"], { message: "pay.errors.chooseDecision" }),
    companyPenaltyAmount: z.string().optional(),
    rejectReason: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.decision === "approve") {
      const amount = trimmed(values.companyPenaltyAmount);
      if (!MONEY.test(amount) || Number(amount) <= 0) ctx.addIssue({ code: "custom", path: ["companyPenaltyAmount"], message: "pay.errors.amountPositive" });
    }
    if (values.decision === "refuse") {
      const reason = trimmed(values.rejectReason);
      if (reason.length < REFUSE_REASON_MIN) ctx.addIssue({ code: "custom", path: ["rejectReason"], message: "pay.errors.reasonShort" });
      else if (reason.length > REFUSE_REASON_MAX) ctx.addIssue({ code: "custom", path: ["rejectReason"], message: "pay.errors.reasonLong" });
    }
  });
export type PenaltyReviewValues = z.infer<typeof penaltyReviewSchema>;

/**
 * PATCH /penalties/:id/revoke and POST /task/incomplete-task-penalties/revoke: a reason with a letter
 * in any language (Arabic is fine); a day-final penalty also picks what the day becomes.
 */
export function penaltyRevokeSchema(choose: boolean) {
  return z.object({
    revokeReason: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().min(1, "pay.errors.revokeReason").max(REFUSE_REASON_MAX, "pay.errors.reasonLong").regex(ANY_LETTER, "pay.errors.revokeReasonLetters")),
    attendanceAction: choose ? z.enum(["approve", "keep_previous"], { message: "pay.errors.chooseDayOutcome" }) : z.string().optional(),
  });
}
export type PenaltyRevokeValues = z.infer<ReturnType<typeof penaltyRevokeSchema>>;
