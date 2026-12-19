/**
 * The "Download list" file: a CSV that Excel opens correctly (UTF-8 with a byte order mark, so
 * Arabic shows; CRLF line ends; every cell quoted). Pure, so it is tested without a server.
 */
import type { MessageKey, MessageValues } from "@/i18n/types";

import { shownName, typeWord, type AccountRow } from "./accounts";

/** Rows asked from the backend per call (its maximum). */
export const EXPORT_PAGE_SIZE = 100;
/** Rows in one file at most. */
export const EXPORT_MAX_ROWS = 5000;
/** The platform's time zone: the file's dates and its name use Kuwait time. */
export const EXPORT_TIME_ZONE = "Asia/Kuwait";

const BOM = "\uFEFF";
/** A cell starting with one of these could run as a formula in Excel (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/;

/** One cell: a formula-looking value gets a leading `'`, then the cell is quoted. */
export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildCsv(lines: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return `${BOM}${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

function parts(value: Date, timeZone: string): Record<string, string> {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(format.formatToParts(value).map((part) => [part.type, part.value]));
}

/** "2026-12-08 22:15" in Kuwait time: Excel reads it as a date and sorts it. "" when there is none. */
export function csvDateTime(value: string | null, timeZone = EXPORT_TIME_ZONE): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const p = parts(date, timeZone);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** `maham-accounts-2026-12-19.csv` (today in Kuwait). */
export function csvFileName(now: Date, timeZone = EXPORT_TIME_ZONE): string {
  const p = parts(now, timeZone);
  return `maham-accounts-${p.year}-${p.month}-${p.day}.csv`;
}

type T = (key: MessageKey, values?: MessageValues) => string;

/**
 * The file: a header row (Name, Account type, Role, Company, Email, Mobile, Status, Last sign-in,
 * Created) in the page language, one line per account, and, when the list had more rows than the
 * file can hold, a last line that says so.
 */
export function accountsCsv(rows: readonly AccountRow[], t: T, { total }: { total: number }): string {
  const header = [
    t("accounts.columns.name"),
    t("accounts.columns.type"),
    t("accounts.columns.role"),
    t("accounts.columns.company"),
    t("accounts.columns.email"),
    t("accounts.columns.mobile"),
    t("accounts.columns.status"),
    t("accounts.columns.lastLogin"),
    t("accounts.columns.created"),
  ];
  const lines: (string | number)[][] = [header];
  for (const row of rows) {
    lines.push([
      shownName(row),
      t(`accounts.types.${typeWord(row.userType)}`),
      row.role || t("accounts.list.noRole"),
      row.company ? row.company.name || t("accounts.list.unnamedCompany") : "",
      row.email,
      row.mobile,
      row.active ? t("accounts.status.active") : t("accounts.status.inactive"),
      row.lastLogin ? csvDateTime(row.lastLogin) : t("accounts.list.neverSignedIn"),
      csvDateTime(row.createdAt),
    ]);
  }
  if (total > rows.length) lines.push([t("accounts.download.cappedLine", { shown: rows.length, total })]);
  return buildCsv(lines);
}
