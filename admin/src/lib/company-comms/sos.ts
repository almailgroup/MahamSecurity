/**
 * SOS in the Company and Site panels (inventory-company-ops §8): the alert site management sends
 * (an optional message of 2 to 255 characters) and the list's date filters in the address.
 */
import { z } from "zod";

import { firstParam, readLimit, readPage, type SearchParams } from "@/lib/companies/list";

export const SOS_MESSAGE_MIN = 2;
export const SOS_MESSAGE_MAX = 255;

export const sosSendSchema = z.object({
  message: z
    .string()
    .trim()
    .max(SOS_MESSAGE_MAX, "companyComms.sos.send.messageLong")
    .refine((value) => value.length === 0 || value.length >= SOS_MESSAGE_MIN, "companyComms.sos.send.messageShort"),
});

export type SosListFilters = { from: string; to: string; page: number; limit: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: string) => (DAY.test(value) && !Number.isNaN(Date.parse(value)) ? value : "");

export function readSosListFilters(params: SearchParams): SosListFilters {
  let from = day(firstParam(params.from));
  let to = day(firstParam(params.to));
  if (from && to && from > to) [from, to] = [to, from];
  return { from, to, page: readPage(firstParam(params.page)), limit: readLimit(firstParam(params.limit)) };
}

/** How long ago, in whole minutes, for "2 minutes ago" on the cards (null for older than a day). */
export function minutesAgo(value: string, now: number): number | null {
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return null;
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  return minutes < 24 * 60 ? minutes : null;
}
