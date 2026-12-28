import "server-only";

import { isOtherOption } from "@/lib/pay/schemas";
import { toPenaltyOptions, type Option, type PenaltyOption, type Workforce } from "@/lib/time/model";
import { arr, idOf, obj, str } from "@/lib/time/read";

import { pageApi } from "../api/client";
import { loadPeopleOptions } from "../time/load";

/** Employees and site supervisors for a person picker (each null when its list could not be loaded). */
export async function loadBothWorkforces(): Promise<Record<Workforce, Option[] | null>> {
  const [employee, supervisor] = await Promise.all([loadPeopleOptions("employee"), loadPeopleOptions("supervisor")]);
  return { employee, supervisor };
}

/**
 * Active penalty options in the page language, and the ids of the "Others" ones, which need comments
 * (the server's isOtherPenaltyOptionTitle reads the English title).
 */
export async function loadPenaltyChoices(lang: string): Promise<{ options: PenaltyOption[] | null; others: string[] }> {
  const result = await pageApi<unknown>("/penalty-options/active");
  if (!result.ok) return { options: null, others: [] };
  const others = arr(result.data)
    .map(obj)
    .filter((row) => isOtherOption(typeof row.title === "string" ? row.title : str(obj(row.title).en)))
    .map((row) => idOf(row));
  return { options: toPenaltyOptions(result.data, lang), others };
}

/** How many rows a list has, from one row of it (null when it could not be read). */
export async function countOf(path: string, query: Record<string, string | number | boolean | undefined>): Promise<number | null> {
  const result = await pageApi<unknown>(path, { query: { ...query, page: 1, limit: 1 } });
  if (!result.ok) return null;
  const total = Number(obj(result.meta).total);
  return Number.isFinite(total) ? total : arr(result.data).length;
}
