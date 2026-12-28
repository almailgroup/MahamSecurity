/**
 * Common settings (GET /setting/get-setting, POST /setting/add-update-setting), grouped by topic.
 * Each group has its own Save: the action sends the stored values with the group's new ones, as the
 * old form sent the whole form. The ranges are the server's (settingValidator). Pure.
 */
import { z } from "zod";

import { arr, num, obj } from "@/lib/time/read";

import { inRange, numberOf, wholeNumber, type Range } from "./numbers";

const range = (min: number, max: number, rangeKey: Range["rangeKey"], fallback: number) => ({ min, max, rangeKey, fallback });

/** Every number of the form: the server's range, and the model's default when nothing is stored. */
export const COMMON_LIMITS = {
  earlyCheckInTime: range(5, 120, "setup.ranges.m5to120", 30),
  autoCheckoutAfterShiftMinutes: range(5, 480, "setup.ranges.m5to480", 120),
  profileUpdateThreshold: range(30, 10080, "setup.ranges.m30to10080", 2880),
  accountDeleteThreshold: range(30, 10080, "setup.ranges.m30to10080", 2880),
  leaveEscalationThreshold: range(30, 10080, "setup.ranges.m30to10080", 2880),
  attendanceApprovalEscalationThreshold: range(30, 10080, "setup.ranges.m30to10080", 2880),
  leavePendingReminderIntervalMinutes: range(1, 10080, "setup.ranges.m1to10080", 1440),
  supportTicketReminderInterval: range(5, 10080, "setup.ranges.m5to10080", 1440),
  supportTicketEscalationInterval: range(5, 10080, "setup.ranges.m5to10080", 2880),
  complaintReminderMinutes: range(5, 10080, "setup.ranges.m5to10080", 1440),
  complaintEscalationMinutes: range(5, 10080, "setup.ranges.m5to10080", 2880),
  incidentReminderMinutes: range(15, 10080, "setup.ranges.m15to10080", 1440),
  incidentAutoUnassignMinutes: range(60, 10080, "setup.ranges.m60to10080", 2880),
  guardOneTimeTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 60),
  guardDailyTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 60),
  guardWeeklyTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 1440),
  siteOneTimeTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 360),
  siteDailyTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 360),
  siteWeeklyTaskReminderMinutes: range(30, 1440, "setup.ranges.m30to1440", 360),
} as const;

export type CommonField = keyof typeof COMMON_LIMITS;
export const COMMON_FIELDS = Object.keys(COMMON_LIMITS) as CommonField[];

/** The number groups, each a form with its own Save. "reminders" and "tasks" sit under Advanced. */
export const COMMON_GROUPS = {
  attendance: ["earlyCheckInTime", "autoCheckoutAfterShiftMinutes"],
  escalation: ["profileUpdateThreshold", "accountDeleteThreshold", "leaveEscalationThreshold", "attendanceApprovalEscalationThreshold"],
  reminders: [
    "leavePendingReminderIntervalMinutes",
    "supportTicketReminderInterval",
    "supportTicketEscalationInterval",
    "complaintReminderMinutes",
    "complaintEscalationMinutes",
    "incidentReminderMinutes",
    "incidentAutoUnassignMinutes",
  ],
  tasks: [
    "guardOneTimeTaskReminderMinutes",
    "guardDailyTaskReminderMinutes",
    "guardWeeklyTaskReminderMinutes",
    "siteOneTimeTaskReminderMinutes",
    "siteDailyTaskReminderMinutes",
    "siteWeeklyTaskReminderMinutes",
  ],
} as const satisfies Record<string, readonly CommonField[]>;

export type CommonGroup = keyof typeof COMMON_GROUPS;
export const COMMON_GROUP_IDS = Object.keys(COMMON_GROUPS) as CommonGroup[];

/** Reminder before escalation: the server refuses a reminder that is not shorter. */
export const COMMON_PAIRS = [
  { first: "supportTicketReminderInterval", second: "supportTicketEscalationInterval", key: "setup.common.errors.ticketOrder" },
  { first: "complaintReminderMinutes", second: "complaintEscalationMinutes", key: "setup.common.errors.complaintOrder" },
  { first: "incidentReminderMinutes", second: "incidentAutoUnassignMinutes", key: "setup.common.errors.incidentOrder" },
] as const satisfies readonly { first: CommonField; second: CommonField; key: string }[];

export type CommonSettings = {
  /** `type` of the stored row (the old form sends 1). */
  type: number;
  values: Record<CommonField, number | null>;
  assetReturn: boolean;
  leavePolicyVisible: boolean;
};

/** The first stored row of GET /setting/get-setting (an array), or the model's defaults. */
export function toCommonSettings(data: unknown): CommonSettings {
  const row = obj(Array.isArray(data) ? arr(data)[0] : data);
  const values = {} as Record<CommonField, number | null>;
  for (const field of COMMON_FIELDS) values[field] = inRange(num(row[field]), COMMON_LIMITS[field]);
  return {
    type: num(row.type) ?? 1,
    values,
    assetReturn: row.guardAssetReturnEnabled === true,
    leavePolicyVisible: row.guardLeavePolicyVisible === true,
  };
}

/** The value a box starts with: the stored one, else the model's default. */
export const shownValue = (settings: CommonSettings, field: CommonField): number => settings.values[field] ?? COMMON_LIMITS[field].fallback;

/** The form check of one number group, with the reminder-before-escalation rule inside the group. */
export function commonGroupSchema(group: CommonGroup) {
  const fields = COMMON_GROUPS[group] as readonly CommonField[];
  const shape = Object.fromEntries(fields.map((field) => [field, wholeNumber(COMMON_LIMITS[field])]));
  return z.object(shape).superRefine((values, ctx) => {
    for (const pair of COMMON_PAIRS) {
      if (!fields.includes(pair.first) || !fields.includes(pair.second)) continue;
      const first = numberOf(values[pair.first] as string | undefined);
      const second = numberOf(values[pair.second] as string | undefined);
      if (first !== null && second !== null && first >= second) ctx.addIssue({ code: "custom", path: [pair.first], message: pair.key });
    }
  });
}

export const employeeSettingsSchema = z.object({
  assetReturn: z.boolean(),
  leavePolicyVisible: z.boolean(),
  /** Asked only when the asset return setting changes: everyone (1) or new employees only (0). */
  applyTo: z.enum(["all", "new", ""]).optional(),
});

export type CommonChanges = Partial<Record<CommonField, number>> & {
  assetReturn?: boolean;
  leavePolicyVisible?: boolean;
  applyTo?: 0 | 1;
};

/**
 * The body of POST /setting/add-update-setting: the stored values with `changes` on top. A stored
 * value outside the server's range is left out, and so is a stored reminder/escalation pair the
 * server would refuse, unless this save changes it.
 */
export function commonBody(current: CommonSettings, changes: CommonChanges): Record<string, unknown> {
  const merged: Partial<Record<CommonField, number>> = {};
  for (const field of COMMON_FIELDS) {
    const value = changes[field] ?? current.values[field];
    const kept = inRange(value, COMMON_LIMITS[field]);
    if (kept !== null) merged[field] = kept;
  }
  for (const pair of COMMON_PAIRS) {
    const first = merged[pair.first];
    const second = merged[pair.second];
    const changed = changes[pair.first] !== undefined || changes[pair.second] !== undefined;
    if (!changed && first !== undefined && second !== undefined && first >= second) {
      delete merged[pair.first];
      delete merged[pair.second];
    }
  }
  return {
    type: current.type,
    ...merged,
    guardAssetReturnEnabled: changes.assetReturn ?? current.assetReturn,
    guardLeavePolicyVisible: changes.leavePolicyVisible ?? current.leavePolicyVisible,
    ...(changes.applyTo !== undefined ? { applyTo: changes.applyTo } : {}),
  };
}
