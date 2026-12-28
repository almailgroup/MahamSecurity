/**
 * Visitors (inventory-company-ops §2): guards register, check in and check out visitors in the
 * app; the web reads, exports and (company) deletes. Rows, the list's filters and query. Pure.
 */
import { cleanSearch, firstParam, isObjectId, readLimit, readPage } from "@/lib/companies/list";
import { isoDay } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";
import { arr, idOf, instant, num, obj, str } from "@/lib/time/read";

import { fileUrlOf, person, type Ref } from "./common";

export const PURPOSES = { visitor: 1, meeting: 2, delivery: 3, interview: 4, maintenance: 5, misc: 6 } as const;
export type Purpose = keyof typeof PURPOSES;
const purposeOf = (value: unknown): Purpose => (Object.keys(PURPOSES) as Purpose[]).find((key) => PURPOSES[key] === num(value)) ?? "misc";

export type Vehicle = { number: string; photo: string | null };

export type Visitor = {
  id: string;
  passId: string;
  name: string;
  mobile: string;
  email: string;
  purpose: Purpose;
  reason: string;
  notes: string;
  checkIn: string;
  checkOut: string;
  site: Ref | null;
  employee: Ref | null;
  vehicles: Vehicle[];
};

/** Identity numbers and pictures: loaded only when someone taps "Show ID". */
export type VisitorId = { civilId: string; passport: string; civilPhotos: string[]; passportPhotos: string[] };

const photos = (value: unknown, base: string) =>
  arr(value)
    .map((entry) => fileUrlOf(obj(obj(entry).fileId).fileUrl ?? obj(entry).fileUrl, base))
    .filter((url): url is string => Boolean(url));

/** One row of GET /visitor/get-visitors, or `visitor` of visitor-details. */
export function toVisitor(value: unknown, base: string): Visitor {
  const row = obj(value);
  return {
    id: idOf(row),
    passId: str(row.visitorPassId),
    name: str(row.name),
    mobile: str(row.mobile),
    email: str(row.email),
    purpose: purposeOf(row.purpose),
    reason: str(row.reason),
    notes: str(row.notes),
    checkIn: instant(row.checkIn),
    checkOut: instant(row.checkOut),
    site: person(row.site),
    employee: person(row.guard),
    vehicles: row.hasVehicle === false ? [] : arr(row.vehicles).map((entry) => {
      const vehicle = obj(entry);
      return { number: str(vehicle.vehicleNo), photo: fileUrlOf(obj(vehicle.vehicleImage).fileUrl, base) };
    }).filter((vehicle) => vehicle.number || vehicle.photo),
  };
}

export function toVisitorId(value: unknown, base: string): VisitorId {
  const row = obj(value);
  return { civilId: str(row.civilId), passport: str(row.passportNumber), civilPhotos: photos(row.civilIdImages, base), passportPhotos: photos(row.passportImages, base) };
}

/** Not started / here now / left. */
export const visitState = (row: Pick<Visitor, "checkIn" | "checkOut">, now = Date.now()): "waiting" | "inside" | "left" =>
  row.checkOut ? "left" : row.checkIn && Date.parse(row.checkIn) <= now ? "inside" : "waiting";

export type ScanEntry = { by: string; place: string; at: string };

export const toScans = (value: unknown): ScanEntry[] =>
  arr(obj(value).movementHistory).map((entry) => {
    const row = obj(entry);
    return { by: str(obj(row.scannedBy).name), place: str(row.location), at: instant(row.createdAt) };
  });

export const VISITOR_VIEWS = ["today", "all", "dates"] as const;
export type VisitorFilters = {
  page: number;
  limit: number;
  /** "today" (default), every day, or chosen dates. */
  view: (typeof VISITOR_VIEWS)[number];
  search: string;
  site: string;
  employee: string;
  from: string;
  to: string;
};

type Params = Record<string, string | string[] | undefined>;

export function readVisitorFilters(params: Params): VisitorFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const view = pick("view");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    view: view === "all" || view === "dates" ? view : "today",
    search: cleanSearch(pick("search")),
    site: isObjectId(pick("site")) ? pick("site") : "",
    employee: isObjectId(pick("employee")) ? pick("employee") : "",
    from: isoDay(pick("from")),
    to: isoDay(pick("to")),
  };
}

/** The server filters check-in dates only when both ends are sent. */
export function visitorQuery(filters: VisitorFilters, panel: "company" | "site", today: string) {
  const range =
    filters.view === "today" ? { fromDate: today, toDate: today } : filters.view === "dates" && (filters.from || filters.to) ? { fromDate: filters.from || filters.to, toDate: filters.to || filters.from } : {};
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search ? searchPattern(filters.search) : undefined,
    siteId: panel === "company" && filters.site ? filters.site : undefined,
    guardId: filters.employee || undefined,
    ...range,
  };
}

export function visitorExportQuery(filters: VisitorFilters, panel: "company" | "site", today: string, format: "excel" | "pdf") {
  const { page: _page, limit: _limit, ...rest } = visitorQuery(filters, panel, today);
  void _page;
  void _limit;
  return { ...rest, exportType: format === "pdf" ? 2 : 1 };
}
