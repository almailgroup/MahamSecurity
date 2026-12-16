import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

/*
 * Platform settings (inventory §8; backend adminSettingController.ts, adminSettingValidator.ts).
 * GET /admin-setting → the stored row or the defaults; POST /admin-setting
 * { supportTicketReminderInterval, supportTicketEscalationInterval, chatMessageEditWindowMinutes? }.
 * Every value is stored in minutes. The page lets people type a number and pick minutes, hours or days.
 */

export const UNIT_MINUTES = { minutes: 1, hours: 60, days: 1440 } as const;
export type TimeUnit = keyof typeof UNIT_MINUTES;
export const timeUnits = Object.keys(UNIT_MINUTES) as TimeUnit[];

export type SettingId = "reminder" | "escalation" | "chatEdit";

/** The server's limits, in minutes. */
export const settingLimits: Record<SettingId, { min: number; max: number; fallback: number; field: string }> = {
  reminder: { min: 5, max: 10080, fallback: 1440, field: "supportTicketReminderInterval" },
  escalation: { min: 5, max: 10080, fallback: 2880, field: "supportTicketEscalationInterval" },
  chatEdit: { min: 1, max: 10080, fallback: 15, field: "chatMessageEditWindowMinutes" },
};

export const settingIds = Object.keys(settingLimits) as SettingId[];

/** 1440 → 1 day; 90 → 90 minutes; 120 → 2 hours: the biggest unit that gives a whole number. */
export function splitMinutes(total: number): { value: number; unit: TimeUnit } {
  const minutes = Math.max(0, Math.round(total));
  if (minutes > 0 && minutes % UNIT_MINUTES.days === 0) return { value: minutes / UNIT_MINUTES.days, unit: "days" };
  if (minutes > 0 && minutes % UNIT_MINUTES.hours === 0) return { value: minutes / UNIT_MINUTES.hours, unit: "hours" };
  return { value: minutes, unit: "minutes" };
}

export function toMinutes(value: number, unit: TimeUnit): number {
  return value * UNIT_MINUTES[unit];
}

export const isTimeUnit = (value: unknown): value is TimeUnit => typeof value === "string" && value in UNIT_MINUTES;

export type AdminSettings = Record<SettingId, number>;

/** The server's answer, with the defaults for anything missing (older rows have no chat window). */
export function toAdminSettings(data: unknown): AdminSettings {
  const record = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  const read = (setting: SettingId) => {
    const value = Number(record[settingLimits[setting].field]);
    return Number.isFinite(value) && value > 0 ? value : settingLimits[setting].fallback;
  };
  return { reminder: read("reminder"), escalation: read("escalation"), chatEdit: read("chatEdit") };
}

/** A whole number typed in the box (Latin or Arabic-Indic digits), or NaN. */
export function readWholeNumber(value: string): number {
  const latin = value
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
  return /^\d{1,6}$/.test(latin) ? Number(latin) : Number.NaN;
}

function timeField(setting: SettingId) {
  const { min, max } = settingLimits[setting];
  return z
    .object({ value: z.string(), unit: z.string() })
    .superRefine((input, ctx) => {
      const amount = readWholeNumber(input.value);
      if (input.value.trim() === "") {
        ctx.addIssue({ code: "custom", message: "settings.errors.required" });
        return;
      }
      if (!Number.isFinite(amount) || amount < 1) {
        ctx.addIssue({ code: "custom", message: "settings.errors.wholeNumber" });
        return;
      }
      const minutes = toMinutes(amount, isTimeUnit(input.unit) ? input.unit : "minutes");
      if (minutes < min || minutes > max) {
        ctx.addIssue({ code: "custom", message: `settings.errors.range.${setting}` satisfies MessageKey });
      }
    });
}

/** Minutes for one setting from the form's raw values, or null when they are not valid. */
export function minutesOf(value: string, unit: string): number | null {
  const amount = readWholeNumber(value);
  if (!Number.isFinite(amount) || amount < 1 || !isTimeUnit(unit)) return null;
  return toMinutes(amount, unit);
}

/**
 * The form sends `reminder`, `reminderUnit`, `escalation`, `escalationUnit`, `chatEdit`, `chatEditUnit`.
 * Errors are dictionary keys; the reminder must come before the escalation (as the server checks).
 */
export const settingsSchema = z
  .object({
    reminder: z.string(),
    reminderUnit: z.string(),
    escalation: z.string(),
    escalationUnit: z.string(),
    chatEdit: z.string(),
    chatEditUnit: z.string(),
  })
  .superRefine((values, ctx) => {
    for (const setting of settingIds) {
      const result = timeField(setting).safeParse({ value: values[setting], unit: values[`${setting}Unit`] });
      if (!result.success) ctx.addIssue({ code: "custom", path: [setting], message: result.error.issues[0]!.message });
    }
    const reminder = minutesOf(values.reminder, values.reminderUnit);
    const escalation = minutesOf(values.escalation, values.escalationUnit);
    if (reminder !== null && escalation !== null && reminder >= escalation) {
      ctx.addIssue({ code: "custom", path: ["reminder"], message: "settings.errors.reminderBeforeEscalation" satisfies MessageKey });
    }
  });

export type SettingsFormValues = z.infer<typeof settingsSchema>;
