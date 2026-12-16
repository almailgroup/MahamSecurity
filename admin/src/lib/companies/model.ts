/**
 * The backend's company, package, employee and site rows turned into plain, safe shapes for the
 * pages. Unknown or missing values become empty strings, 0 or null, so the pages never crash on
 * an odd row (the old list crashed when `meta` was missing).
 */
import { toAmount } from "./format";

type Row = Record<string, unknown>;

const isRecord = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
const num = (value: unknown): number => {
  const parsed = toAmount(value);
  return parsed === null ? 0 : parsed;
};
const id = (value: unknown): string => (typeof value === "string" ? value : isRecord(value) ? str(value._id) : "");

/** The rows of a list answer. `data: {}` (the package list when nothing matches) gives []. */
export function rowsOf(data: unknown): Row[] {
  return Array.isArray(data) ? data.filter(isRecord) : [];
}

export type PackageSummary = {
  id: string;
  title: string;
  amount: number;
  guardLimit: number;
  siteLimit: number;
};

export type Company = {
  id: string;
  /** The company's name (`cmpName`). Old companies may have none; the owner's name stands in. */
  companyName: string;
  ownerName: string;
  email: string;
  mobile: string;
  active: boolean;
  expiryDate: string;
  guardLimit: number;
  siteLimit: number;
  photo: string;
  timezone: string;
  package: PackageSummary | null;
};

export function toCompany(row: Row): Company {
  const pkg = isRecord(row.packageId) ? row.packageId : null;
  const ownerName = str(row.name).trim();
  return {
    id: str(row._id),
    companyName: str(row.cmpName).trim() || ownerName,
    ownerName,
    email: str(row.email),
    mobile: str(row.mobile),
    active: Number(row.isActive) === 1,
    expiryDate: str(row.expiryDate),
    guardLimit: num(row.guardLimit),
    siteLimit: num(row.siteLimit),
    photo: str(row.profileImage),
    timezone: str(row.attendanceTimezone),
    package:
      pkg && id(pkg)
        ? {
            id: id(pkg),
            title: str(pkg.title),
            amount: num(pkg.amount),
            guardLimit: num(pkg.guardLimit),
            siteLimit: num(pkg.siteLimit),
          }
        : null,
  };
}

export type Package = PackageSummary & {
  /** 1 monthly, 2 quarterly, 3 yearly; 0 or missing: none (the form never sets it). */
  interval: number;
};

export function toPackage(row: Row): Package {
  const interval = Number(row.interval);
  return {
    id: str(row._id),
    title: str(row.title),
    amount: num(row.amount),
    guardLimit: num(row.guardLimit),
    siteLimit: num(row.siteLimit),
    interval: [1, 2, 3].includes(interval) ? interval : 0,
  };
}

/** How many companies are on each package, by package id. */
export function companiesPerPackage(companies: Company[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const company of companies) {
    if (!company.package) continue;
    counts.set(company.package.id, (counts.get(company.package.id) ?? 0) + 1);
  }
  return counts;
}

export type Employee = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  number: string;
  type: string;
  site: string;
  joinDate: string;
  active: boolean;
  documentsExpired: boolean;
};

export function toEmployee(row: Row): Employee {
  const guard = isRecord(row.guard) ? row.guard : {};
  const type = isRecord(row.guardType) ? row.guardType : {};
  const site = isRecord(row.siteDetails) ? row.siteDetails : {};
  return {
    id: str(row._id),
    name: str(row.name),
    email: str(row.email),
    mobile: str(row.mobile),
    number: str(guard.guardNumber),
    type: str(type.title),
    site: str(site.name),
    joinDate: str(guard.joinDate),
    active: Number(row.isActive) === 1,
    documentsExpired: row.isDocumentExpired === true,
  };
}

export type Option = { value: string; label: string };

/** Guard types or sites for a filter select. */
export function toOptions(data: unknown, labelKey: "title" | "name"): Option[] {
  return rowsOf(data)
    .map((row) => ({ value: str(row._id), label: str(row[labelKey]) }))
    .filter((option) => option.value && option.label);
}

export type Site = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  address: string;
  radius: number | null;
  active: boolean;
  createdAt: string;
};

function fullAddress(value: unknown): string {
  if (!isRecord(value)) return "";
  return str(value.fullAddress) || str(value.displayAddress);
}

export function toSite(row: Row): Site {
  const radius = toAmount(row.allowedRadius);
  return {
    id: str(row._id),
    name: str(row.name),
    email: str(row.email),
    mobile: str(row.mobile),
    address: fullAddress(row.address),
    radius: radius !== null && radius > 0 ? radius : null,
    active: Number(row.isActive) === 1,
    createdAt: str(row.createdAt),
  };
}

export type SiteDetails = Site & {
  country: string;
  state: string;
  city: string;
  /** [latitude, longitude] when the site has a location. */
  point: [number, number] | null;
  selfieReminders: number | null;
  selfieTimeout: number | null;
  photo: string;
};

export function toSiteDetails(row: Row): SiteDetails {
  const address = isRecord(row.address) ? row.address : {};
  const location = isRecord(row.location) ? row.location : {};
  const coordinates = Array.isArray(location.coordinates) ? location.coordinates.map(Number) : [];
  const [longitude, latitude] = coordinates;
  const point: [number, number] | null =
    coordinates.length === 2 &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    !(latitude === 0 && longitude === 0)
      ? [latitude as number, longitude as number]
      : null;
  const optionalNumber = (value: unknown) => (value === null || value === undefined ? null : toAmount(value));
  return {
    ...toSite(row),
    country: str(address.country),
    state: str(address.state),
    city: str(address.city),
    point,
    selfieReminders: optionalNumber(row.selfieReminderCount),
    selfieTimeout: optionalNumber(row.selfieActionTimeoutMinutes),
    photo: str(row.profileImage),
  };
}

export type Place = { country: string; state: string; city: string };

export type EmployeeDetails = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  photo: string;
  active: boolean;
  number: string;
  gender: "male" | "female" | "other" | "";
  dateOfBirth: string;
  nationality: string;
  language: string;
  qualification: string;
  experience: number | null;
  height: string;
  weight: string;
  type: string;
  site: string;
  joinDate: string;
  weekOffDays: number[];
  leavePolicy: string;
  civilId: string;
  civilIdExpiry: string;
  passport: string;
  passportExpiry: string;
  licence: string;
  licenceExpiry: string;
  permanentAddress: string;
  permanentPlace: Place;
  presentAddress: string;
  presentPlace: Place;
  notes: string;
  files: { url: string; name: string }[];
};

function place(value: unknown): Place {
  const record = isRecord(value) ? value : {};
  return {
    country: str(record.country),
    state: str(record.state),
    city: str(record.city),
  };
}

export function toEmployeeDetails(row: Row): EmployeeDetails {
  const guard = isRecord(row.guard) ? row.guard : {};
  const type = isRecord(row.guardType) ? row.guardType : {};
  const site = isRecord(row.siteDetails) ? row.siteDetails : {};
  const policy = isRecord(row.leavePolicyDetails) ? row.leavePolicyDetails : {};
  const gender = str(guard.gender).toLowerCase();
  const experience = guard.experience === null || guard.experience === undefined ? null : toAmount(guard.experience);
  const files = (Array.isArray(row.guardDocuments) ? row.guardDocuments : [])
    .filter(isRecord)
    .map((file) => ({ url: str(file.fileUrl), name: str(file.name) }))
    .filter((file) => file.url);
  return {
    id: str(row._id),
    name: str(row.name),
    email: str(row.email),
    mobile: str(row.mobile),
    photo: str(row.profileImage),
    active: Number(row.isActive) === 1,
    number: str(guard.guardNumber),
    gender: gender === "male" || gender === "female" || gender === "other" ? gender : "",
    dateOfBirth: str(guard.dateOfBirth),
    nationality: str(row.nationalityDisplay) || str(guard.nationalityDisplay),
    language: str(guard.language),
    qualification: str(guard.qualification),
    experience,
    height: str(guard.height),
    weight: str(guard.weight),
    type: str(type.title),
    site: str(site.name),
    joinDate: str(guard.joinDate),
    weekOffDays: Array.isArray(guard.weekOffDays)
      ? guard.weekOffDays.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      : [],
    leavePolicy: str(policy.policyName),
    civilId: str(guard.civilId),
    civilIdExpiry: str(guard.civilIdExpiryDate),
    passport: str(guard.passportNumber),
    passportExpiry: str(guard.passportExpiryDate),
    licence: str(guard.drivingLicence),
    licenceExpiry: str(guard.drivingLicenceExpiryDate),
    permanentAddress: fullAddress(row.address),
    permanentPlace: place(row.permanentAddressLocation),
    presentAddress: isRecord(guard.presentAddress) ? fullAddress(guard.presentAddress) : str(guard.presentAddress),
    presentPlace: place(row.presentAddressLocation),
    notes: str(guard.notes),
    files,
  };
}

/** GET /dashboard/get-dashboard (admin part). Missing numbers are 0. */
export type DashboardTotals = {
  companies: number;
  companiesToday: number;
  siteManagement: number;
  siteManagementToday: number;
  siteSupervisors: number;
  siteSupervisorsToday: number;
  employees: number;
  employeesToday: number;
  activeEmployees: number;
  openTickets: number;
};

export function toDashboardTotals(data: unknown): DashboardTotals {
  const root = isRecord(data) ? data : {};
  const section = (key: string): Row => (isRecord(root[key]) ? (root[key] as Row) : {});
  const count = (value: unknown) => Math.max(0, Math.trunc(num(value)));
  const company = section("company");
  const sites = section("sites");
  const guard = section("guard");
  const ticket = section("supportTicket");
  return {
    companies: count(company.totalCompanies),
    companiesToday: count(company.todayCompanies),
    siteManagement: count(sites.totalSiteManagement),
    siteManagementToday: count(sites.todaySiteManagement),
    siteSupervisors: count(sites.totalSiteSupervisors),
    siteSupervisorsToday: count(sites.todaySiteSupervisors),
    employees: count(guard.totalGuards),
    employeesToday: count(guard.todayGuards),
    activeEmployees: count(guard.activeGuards),
    openTickets: count(ticket.pendingCompanySupportTickets),
  };
}

const ENGLISH_MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/**
 * GET /package/package-revenue-graph → twelve amounts, January first. The server names months in
 * English (`{ month: "January", amount }`); rows are matched by that name, else by position.
 */
export function toMonthlyRevenue(data: unknown): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  rowsOf(data).forEach((row, index) => {
    const byName = ENGLISH_MONTHS.indexOf(str(row.month).trim().toLowerCase());
    const month = byName >= 0 ? byName : index;
    if (month < 12) months[month] = Math.max(0, num(row.amount));
  });
  return months;
}
