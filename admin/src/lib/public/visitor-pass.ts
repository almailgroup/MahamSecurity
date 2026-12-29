/**
 * The public visitor pass (ops inventory §2.5): what a visitor shows the guard at the gate.
 * GET /visitor/public/pass/:id takes the record id or the pass number (`VS-261229-A1B2C3`) and
 * needs no sign-in. Pure, so the page and the tests share one rule.
 *
 * The reply also holds the visitor's mobile number and email; they are dropped here and never
 * reach the page (owner question 5 is open, so the safe choice is to hide them).
 */
import { DEFAULT_ZONE } from "@/lib/companies/dates";
import { toVisitor, type Purpose, type Vehicle } from "@/lib/ops/visitors";
import { obj, str } from "@/lib/time/read";

const OBJECT_ID = /^[a-f0-9]{24}$/i;
/** `VS-YYMMDD-XXXXXX` (backend generateUniquePassId) and other two-letter codes, as typed or scanned. */
const PASS_NUMBER = /^[a-z]{2}-[a-z0-9-]{3,30}$/i;

/**
 * The id to ask the server for, or null when it cannot be a pass (the page then says "not found"
 * without calling the server). Pass numbers are upper case on the server.
 */
export function passCodeOf(raw: string | null | undefined): string | null {
  let text = "";
  try {
    text = decodeURIComponent(String(raw ?? "")).trim();
  } catch {
    return null;
  }
  if (OBJECT_ID.test(text)) return text.toLowerCase();
  if (PASS_NUMBER.test(text)) return text.toUpperCase();
  return null;
}

export type PublicPass = {
  /** The pass number, or the record id for old visitors without one (what the QR link holds). */
  code: string;
  /** The pass number as printed, or "" for old visitors. */
  passNumber: string;
  name: string;
  site: string;
  purpose: Purpose;
  reason: string;
  notes: string;
  checkIn: string;
  checkOut: string;
  vehicles: Vehicle[];
  /** The time zone the times are shown in (the reply's, else Kuwait). */
  zone: string;
};

const isZone = (value: string) => {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * The site's or company's time zone when the reply gives one (the backend does not send one
 * today), else Kuwait.
 */
export function passZone(visitor: unknown): string {
  const row = obj(visitor);
  const site = obj(row.site);
  const company = obj(row.company);
  const found = [row.timezone, row.attendanceTimezone, site.attendanceTimezone, site.timezone, company.attendanceTimezone]
    .map((value) => str(value).trim())
    .find(isZone);
  return found ?? DEFAULT_ZONE;
}

/** `data` of GET /visitor/public/pass/:id (`{ visitor }`), or null when there is no visitor in it. */
export function toPublicPass(data: unknown, imageBase: string): PublicPass | null {
  const raw = obj(data).visitor;
  const visitor = toVisitor(raw, imageBase);
  if (!visitor.id && !visitor.passId) return null;
  return {
    code: visitor.passId || visitor.id,
    passNumber: visitor.passId,
    name: visitor.name,
    site: visitor.site?.name ?? "",
    purpose: visitor.purpose,
    reason: visitor.reason,
    notes: visitor.notes,
    checkIn: visitor.checkIn,
    checkOut: visitor.checkOut,
    vehicles: visitor.vehicles,
    zone: passZone(raw),
  };
}

/** Active until the guard checks the visitor out (as the old page): expired once check-out has passed. */
export function passState(pass: Pick<PublicPass, "checkOut">, now = Date.now()): "active" | "expired" {
  const out = Date.parse(pass.checkOut);
  return Number.isFinite(out) && out <= now ? "expired" : "active";
}

/** "GMT+3" for a zone at an instant (Latin digits in every language). */
export function zoneOffset(zone: string, at: number = Date.now()): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
      .formatToParts(new Date(at))
      .find((entry) => entry.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

/** The place part of a zone name: `Asia/Kuwait` → "Kuwait", `America/New_York` → "New York". */
export const zonePlace = (zone: string) => (zone.split("/").pop() ?? zone).replace(/_/g, " ");
