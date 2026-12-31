/**
 * All accounts (GET /user/all-accounts, platform owner only): every account on Maham with its
 * account type, role and company. Pure helpers: the filters in the address, the backend's rows as
 * plain data, and which page (or the details dialog) each kind of account opens.
 */
import {
  cleanSearch,
  firstParam,
  isObjectId,
  readLimit,
  readPage,
  type SearchParams,
} from "@/lib/companies/list";

/** The backend's account types (backend/src/utils/enum.ts UserType). 7 is not used. */
export const AccountType = {
  ADMIN: 1,
  SUB_ADMIN: 2,
  COMPANY_OWNER: 3,
  COMPANY_STAFF: 4,
  EMPLOYEE: 5,
  SITE_MANAGEMENT: 6,
  SITE_SUPERVISOR: 8,
} as const;

export type AccountTypeNumber = (typeof AccountType)[keyof typeof AccountType];

/** The type filter as the address writes it, in the order the choice lists them. */
export const typeFilters = {
  admin: AccountType.ADMIN,
  "sub-admin": AccountType.SUB_ADMIN,
  "company-owner": AccountType.COMPANY_OWNER,
  "company-staff": AccountType.COMPANY_STAFF,
  employee: AccountType.EMPLOYEE,
  "site-management": AccountType.SITE_MANAGEMENT,
  "site-supervisor": AccountType.SITE_SUPERVISOR,
} as const;

export type TypeFilter = keyof typeof typeFilters;
export const TYPE_FILTERS = Object.keys(typeFilters) as TypeFilter[];

/** The dictionary word of each type: `accounts.types.<key>` (one) and `accounts.filters.types.<key>` (many). */
export type TypeWord =
  | "admin"
  | "subAdmin"
  | "companyOwner"
  | "companyStaff"
  | "employee"
  | "siteManagement"
  | "siteSupervisor";

const typeWords: Record<AccountTypeNumber, TypeWord> = {
  1: "admin",
  2: "subAdmin",
  3: "companyOwner",
  4: "companyStaff",
  5: "employee",
  6: "siteManagement",
  8: "siteSupervisor",
};

export const filterWords: Record<TypeFilter, TypeWord> = {
  admin: "admin",
  "sub-admin": "subAdmin",
  "company-owner": "companyOwner",
  "company-staff": "companyStaff",
  employee: "employee",
  "site-management": "siteManagement",
  "site-supervisor": "siteSupervisor",
};

export function isAccountType(value: unknown): value is AccountTypeNumber {
  return typeof value === "number" && value in typeWords;
}

/** The word for an account type; an unknown type (the backend never sends one) reads as "Account". */
export function typeWord(userType: number): TypeWord | "unknown" {
  return isAccountType(userType) ? typeWords[userType] : "unknown";
}

/** The admin and sub admins belong to the platform, not to a company. */
export function belongsToCompany(userType: number): boolean {
  return userType !== AccountType.ADMIN && userType !== AccountType.SUB_ADMIN;
}

/* ---------------------------------------------------------------------------------------------- */
/* Filters in the address                                                                         */
/* ---------------------------------------------------------------------------------------------- */

export type AccountStatusFilter = "" | "active" | "inactive";

export type AccountFilters = {
  search: string;
  type: TypeFilter | "";
  status: AccountStatusFilter;
  /** The company owner's user id (the id of the company page). */
  company: string;
  page: number;
  limit: number;
};

export function readTypeFilter(value: string): TypeFilter | "" {
  return (TYPE_FILTERS as string[]).includes(value) ? (value as TypeFilter) : "";
}

export function readAccountStatus(value: string): AccountStatusFilter {
  return value === "active" || value === "inactive" ? value : "";
}

/** `?search=ali&type=employee&status=active&company=<id>&page=2&limit=25` → filters; anything odd is dropped. */
export function readAccountFilters(params: SearchParams): AccountFilters {
  const company = firstParam(params.company);
  return {
    search: cleanSearch(firstParam(params.search)),
    type: readTypeFilter(firstParam(params.type)),
    status: readAccountStatus(firstParam(params.status)),
    company: isObjectId(company) ? company.toLowerCase() : "",
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
  };
}

export function isFiltered(filters: Pick<AccountFilters, "search" | "type" | "status" | "company">): boolean {
  return Boolean(filters.search || filters.type || filters.status || filters.company);
}

/** The values the list keeps in its address (page 1 and 10 rows are left out by `listHref`). */
export function filterValues(filters: AccountFilters) {
  return {
    search: filters.search,
    type: filters.type,
    status: filters.status,
    company: filters.company,
    limit: filters.limit,
    page: filters.page,
  };
}

/**
 * The query of GET /user/all-accounts. The server escapes `search` itself, so it goes as typed
 * (trimmed): escaping it here too would break searches with `+` or `.`.
 */
export function accountQuery(filters: AccountFilters): Record<string, string | number | undefined> {
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search || undefined,
    userType: filters.type ? typeFilters[filters.type] : undefined,
    status: filters.status === "active" ? 1 : filters.status === "inactive" ? 2 : undefined,
    companyId: filters.company || undefined,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Rows                                                                                           */
/* ---------------------------------------------------------------------------------------------- */

export type AccountRow = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  /** Storage key of the photo ("" when none). */
  photo: string;
  userType: number;
  active: boolean;
  /** ISO time of the last sign-in, or null when none is recorded. */
  lastLogin: string | null;
  createdAt: string | null;
  /** The role's name, or "" for no role (or a role without a name). */
  role: string;
  /** The company the account belongs to; null for the admin and sub admins. */
  company: { id: string; name: string } | null;
};

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/** An ISO time, or null for a missing or unreadable date. */
export function readDate(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) return null;
  if (value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * One row of GET /user/all-accounts. `isActive` 1 is active, anything else inactive. The admin and
 * sub admins never get a company: the backend gives sub admins made in the panel the creating
 * admin as their `companyId`, which is not a company.
 */
export function toAccountRow(raw: unknown): AccountRow | null {
  if (!isRecord(raw)) return null;
  const id = str(raw._id);
  if (!isObjectId(id)) return null;
  const userType = Number(raw.userType);
  const role = isRecord(raw.role) ? str(raw.role.roleName).trim() : "";
  const company = isRecord(raw.company) ? raw.company : null;
  const companyId = company ? str(company._id) : "";
  return {
    id,
    name: str(raw.name).trim(),
    email: str(raw.email).trim(),
    mobile: str(raw.mobile).trim(),
    photo: str(raw.profileImage),
    userType: Number.isFinite(userType) ? userType : 0,
    active: Number(raw.isActive) === 1,
    lastLogin: readDate(raw.lastLogin),
    createdAt: readDate(raw.createdAt),
    role,
    company:
      belongsToCompany(userType) && company && isObjectId(companyId)
        ? { id: companyId, name: str(company.name).trim() }
        : null,
  };
}

export function toAccountRows(data: unknown): AccountRow[] {
  return (Array.isArray(data) ? data : []).map(toAccountRow).filter((row): row is AccountRow => row !== null);
}

/** What the list writes as the person's name: the name, else the email, else the mobile number. */
export function shownName(row: Pick<AccountRow, "name" | "email" | "mobile">): string {
  return row.name || row.email || row.mobile;
}

/* ---------------------------------------------------------------------------------------------- */
/* Where a row opens                                                                              */
/* ---------------------------------------------------------------------------------------------- */

export type OpenTarget =
  /** A page that already exists for this kind of account (path without the language). */
  | { kind: "page"; path: `/${string}` }
  /** No page in this portal: a small read-only details dialog. */
  | { kind: "details" }
  /** Nothing to open (another platform admin). */
  | { kind: "none" };

/**
 * Sub admin → their page; company owner → the company page; employee → the employee page inside
 * their company (GET /gaurd/get-guard takes the employee's user id); the admin → My account when it
 * is the person signed in, otherwise nothing; company staff, site management and site supervisors
 * have no page in this portal, so they open the details dialog.
 */
export function openTarget(row: Pick<AccountRow, "id" | "userType" | "company">, selfId: string): OpenTarget {
  switch (row.userType) {
    case AccountType.ADMIN:
      return row.id === selfId ? { kind: "page", path: "/profile" } : { kind: "none" };
    case AccountType.SUB_ADMIN:
      return { kind: "page", path: `/sub-admins/${row.id}` };
    case AccountType.COMPANY_OWNER:
      return { kind: "page", path: `/companies/${row.id}` };
    case AccountType.EMPLOYEE:
      return row.company
        ? { kind: "page", path: `/companies/${row.company.id}/employees/${row.id}` }
        : { kind: "details" };
    default:
      return { kind: "details" };
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Delete                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

/**
 * How a row is deleted from All accounts, or null when it can't be: the platform admin (yourself
 * or another admin) never. A company owner is deleted with their whole company (DELETE
 * /company/delete-company, after typing the company name); every other account on its own (DELETE
 * /user/all-accounts/delete, which runs the same checks as the company's own Delete).
 */
export type DeleteKind = "company" | "account";

export function deleteKind(row: Pick<AccountRow, "id" | "userType">, selfId: string): DeleteKind | null {
  if (row.id === selfId) return null;
  switch (row.userType) {
    case AccountType.COMPANY_OWNER:
      return "company";
    case AccountType.SUB_ADMIN:
    case AccountType.COMPANY_STAFF:
    case AccountType.EMPLOYEE:
    case AccountType.SITE_MANAGEMENT:
    case AccountType.SITE_SUPERVISOR:
      return "account";
    default:
      return null;
  }
}

/** The company page of the account's company (types 3 to 8), or null. */
export function companyPath(row: Pick<AccountRow, "company">): `/${string}` | null {
  return row.company ? `/companies/${row.company.id}` : null;
}
