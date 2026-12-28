/**
 * Holidays (GET /holiday-setting/get-holiday-setting, POST /holiday-setting/add-holiday-setting):
 * one year's list in the company's time zone. Each holiday is saved as it is added, one per call,
 * because the server checks only the first one it gets (title 2–255 letters, digits and spaces; a
 * day after today). Pure.
 */
import { z } from "zod";

import { isoDay, ymdInZone } from "@/lib/companies/dates";
import { firstParam, type SearchParams } from "@/lib/companies/list";
import { arr, idOf, obj, str } from "@/lib/time/read";

export const HOLIDAY_TITLE = /^[\p{L}\p{M}0-9 ]+$/u;
export const HOLIDAY_TITLE_MIN = 2;
export const HOLIDAY_TITLE_MAX = 255;

export type Holiday = { id: string; title: string; day: string };

/** Each stored date is the company's midnight; shown as its day there. Sorted by day. */
export function toHolidays(data: unknown, zone: string): Holiday[] {
  return arr(data)
    .map((entry) => {
      const row = obj(entry);
      return { id: idOf(row), title: str(row.title), day: ymdInZone(str(row.date), zone) };
    })
    .filter((row) => row.id && row.day)
    .sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
}

/** The old page's years: five back, ten ahead. */
export function yearChoices(thisYear: number): number[] {
  return Array.from({ length: 16 }, (_, index) => thisYear - 5 + index);
}

export function readYear(params: SearchParams, thisYear: number): number {
  const year = Number(firstParam(params.year));
  return yearChoices(thisYear).includes(year) ? year : thisYear;
}

/** The title rule of the server, and a day after today in the company's zone (today is refused too). */
export function holidaySchema(today: string) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(HOLIDAY_TITLE_MIN, "setup.holidays.errors.titleLength")
      .max(HOLIDAY_TITLE_MAX, "setup.holidays.errors.titleLength")
      .regex(HOLIDAY_TITLE, "setup.holidays.errors.titleCharacters"),
    day: z
      .string()
      .refine((value) => Boolean(isoDay(value)), "setup.holidays.errors.day")
      .refine((value) => !isoDay(value) || value > today, "setup.holidays.errors.future"),
  });
}

/** The first day holidays can be added on (tomorrow in the company's zone). */
export function firstOpenDay(today: string): string {
  const next = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000);
  return next.toISOString().slice(0, 10);
}
