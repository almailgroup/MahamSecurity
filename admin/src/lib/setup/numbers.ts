/**
 * Whole numbers typed into the settings forms (minutes, counts), checked against the server's own
 * ranges, and minutes read as days, hours and minutes ("2880 minutes" is "2 days"). Pure.
 */
import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

export type Range = { min: number; max: number; rangeKey: MessageKey };

/** A box that must hold a whole number in the range (its message names the range). */
export function wholeNumber({ min, max, rangeKey }: Range) {
  return z
    .string()
    .trim()
    .min(1, "setup.errors.required")
    .regex(/^\d{1,6}$/, "setup.errors.whole")
    .refine((value) => {
      const number = Number(value);
      return number >= min && number <= max;
    }, rangeKey);
}

/** Like `wholeNumber`, but an empty box is allowed (it means "the same as the company"). */
export function optionalWholeNumber(range: Range) {
  return z.union([z.literal(""), wholeNumber(range)]);
}

/** The number in a checked box, or null for an empty one. */
export const numberOf = (value: string | undefined): number | null => (value && value.trim() ? Number(value.trim()) : null);

/** A stored number inside the range, or null (so a bad stored value is never sent back). */
export const inRange = (value: number | null | undefined, { min, max }: { min: number; max: number }): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;

export type Duration = { days: number; hours: number; minutes: number };

/** 2880 → 2 days; 90 → 1 hour 30 minutes; 0 → 0 minutes. */
export function durationParts(total: number): Duration {
  const whole = Math.max(0, Math.floor(total));
  return { days: Math.floor(whole / 1440), hours: Math.floor((whole % 1440) / 60), minutes: whole % 60 };
}
