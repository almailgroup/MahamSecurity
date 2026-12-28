/**
 * Times and days of the time pages, as people read them: "10:00 PM", "8 Dec 2026", "8 Dec 2026,
 * 10:00 PM", in the company's attendance time zone and with Latin digits in Arabic too.
 */
import { formatDay as sharedDay, formatKwd, formatTime as sharedTime } from "@/lib/companies/format";

/**
 * The server and the browser can write the space before AM/PM differently (U+202F or a plain
 * space), which breaks hydration; the time pages always use plain spaces.
 */
const plain = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

/**
 * One time or day inside a range: its spaces do not break ("4:00 PM" stays on one line in a
 * narrow column). In Arabic a time is digits plus an Arabic "ص"/"م", so two of them joined by a
 * dash get mixed up by the browser's right-to-left ordering; each piece is isolated there
 * (U+2068 … U+2069, invisible) so it reads "10:00 م – 6:00 ص" the right way round.
 */
const piece = (text: string, intlLocale: string) => {
  const whole = text.replace(/ /g, "\u00a0");
  return intlLocale.startsWith("ar") ? `\u2068${whole}\u2069` : whole;
};

/** "8 Dec 2026" (a `YYYY-MM-DD` day, or an instant in the zone). */
export const formatDay = (value: string, intlLocale: string, zone?: string): string => plain(sharedDay(value, intlLocale, zone));

/** "10:00 PM" for an instant in the zone (one piece: it never breaks before "PM"). */
export const formatTime = (value: string | number, intlLocale: string, zone?: string): string =>
  plain(sharedTime(value, intlLocale, zone)).replace(/ /g, "\u00a0");

/** A shift's "22:00" as "10:00 PM". */
export function formatClock(hhmm: string, intlLocale: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return "";
  return formatTime(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2])), intlLocale, "UTC");
}

/** "10:00 PM – 6:00 AM" (the dash reads the right way round in Arabic too). */
export function shiftHours(start: string, end: string, intlLocale: string): string {
  const from = formatClock(start, intlLocale);
  const to = formatClock(end, intlLocale);
  return from && to ? `${piece(from, intlLocale)} – ${piece(to, intlLocale)}` : from || to;
}

/** "8 Dec 2026, 10:00 PM" for an instant in the zone, or "". */
export function formatDayTime(value: string, intlLocale: string, zone: string): string {
  if (!value) return "";
  const dayText = formatDay(value, intlLocale, zone);
  const time = formatTime(value, intlLocale, zone);
  if (!dayText || !time) return "";
  return `${piece(dayText, intlLocale)}${intlLocale.startsWith("ar") ? "،" : ","} ${piece(time, intlLocale)}`;
}

/** "8 Dec 2026 – 12 Dec 2026" for two `YYYY-MM-DD` days. */
export function formatDays(from: string, to: string, intlLocale: string): string {
  const start = formatDay(from, intlLocale);
  const end = formatDay(to, intlLocale);
  if (!start) return end;
  if (!end || start === end) return start;
  return `${piece(start, intlLocale)} – ${piece(end, intlLocale)}`;
}

/** Penalties as stored: the server keeps them with 2 decimals; shown with the dinar's 3. */
export const formatPenalty = (amount: number | null, intlLocale: string) => (amount === null ? "" : formatKwd(amount, intlLocale));

/** Minutes worked as hours and minutes, e.g. { hours: 8, minutes: 30 }. */
export function splitMinutes(total: number): { hours: number; minutes: number } {
  const whole = Math.max(0, Math.round(total));
  return { hours: Math.floor(whole / 60), minutes: whole % 60 };
}

/** A map of the spot, opened in a new tab (OpenStreetMap, no key needed). */
export function mapHref(lat: number, lng: number): string {
  const la = lat.toFixed(6);
  const lo = lng.toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=18/${la}/${lo}`;
}

/** An instant's time of day in the zone as "HH:mm" (24 hours), for time inputs. */
export function hhmmInZone(value: string, zone: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "";
  return hour && minute ? `${hour}:${minute}` : "";
}

/**
 * Site instructions have no language of their own: the first letter of the text says whether it
 * is Arabic (right to left) or not, so an English instruction on an Arabic page still reads well.
 */
export function htmlLang(html: string): "ar" | "en" {
  const text = html.replace(/<[^>]*>/g, " ");
  const first = /[A-Za-z\u0600-\u06FF]/.exec(text)?.[0] ?? "";
  return /[\u0600-\u06FF]/.test(first) ? "ar" : "en";
}
