/**
 * GET /user/all-accounts, like the backend's controllers/user/allAccountsController.ts and its
 * route (routes/user/profileRoutes.ts, JwtAuth([UserType.ADMIN])): same query, filters, paging,
 * sort, answer and errors.
 *
 * The practice server keeps employees, sites and site supervisors in their own lists (the backend
 * has them all in the users collection), so they are gathered here first. Sub admins get the
 * platform owner as `companyId`, as the backend's add-sub-admin stores it; the backend then
 * answers a "company" for them (the owner's name), and the app has to ignore it.
 */
import { fail, UserType } from "../lib/helpers.mjs";
import { companyDb } from "./companies.mjs";

const LISTED_TYPES = [
  UserType.ADMIN,
  UserType.SUB_ADMIN,
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];
const TYPE_NAMES = Object.fromEntries(Object.entries(UserType).map(([name, value]) => [value, name]));
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const PLATFORM_OWNER = "65f0a1b2c3d4e5f607182901";
const OBJECT_ID = /^[a-f0-9]{24}$/i;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const positiveInt = (value, fallback) => {
  const n = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Every account the backend's users collection would hold. */
function allAccounts(db) {
  companyDb(db);
  const extras = db.accountExtras ?? {};
  const profiles = extras.supervisorProfiles ?? {};
  const lastLogins = extras.lastLogins ?? {};
  // Deleting a company deletes everyone in it; the extra staff live outside the lists it updates.
  const deleted = new Set(db.users.filter((user) => user.isDeleted !== 0).map((user) => user._id));
  const people = [
    ...db.users.map((user) => (user.userType === UserType.SUB_ADMIN ? { companyId: PLATFORM_OWNER, ...user } : user)),
    ...(extras.companyStaff ?? []).map((staff) => (deleted.has(staff.companyId) ? { ...staff, isDeleted: 1 } : staff)),
    ...db.guards,
    ...db.sites,
    ...db.siteSupervisors.map((supervisor) => ({ ...profiles[supervisor._id], ...supervisor })),
  ];
  return people.map((person) => ({ lastLogin: lastLogins[person._id] ?? null, ...person }));
}

/** buildAllAccountsMatch: deleted accounts never; type, status, company and search filters. */
function matcher(query) {
  const requested = String(query.userType ?? "")
    .split(",")
    .map((type) => Number(type.trim()))
    .filter((type) => LISTED_TYPES.includes(type));
  const types = requested.length ? requested : LISTED_TYPES;
  const status = String(query.status ?? "");
  const companyId = String(query.companyId ?? "");
  const company = companyId && OBJECT_ID.test(companyId) ? companyId.toLowerCase() : "";
  const search = String(query.search ?? "").trim().slice(0, MAX_SEARCH_LENGTH);
  const pattern = search ? new RegExp(escapeRegex(search), "i") : null;
  return (account) => {
    if (account.isDeleted !== 0) return false;
    if (!types.includes(account.userType)) return false;
    if (status === "1" && account.isActive !== 1) return false;
    if (status === "2" && account.isActive === 1) return false;
    if (company) {
      const own = account._id === company && account.userType === UserType.COMPANY;
      if (!own && account.companyId !== company) return false;
    }
    if (pattern) {
      const fields = [account.name, account.email, account.mobile].filter((value) => typeof value === "string");
      if (!fields.some((value) => pattern.test(value))) return false;
    }
    return true;
  };
}

/** `{ userType: 1, name: 1, _id: 1 }`: no collation, so names compare by code point; a missing name comes first. */
function byTypeThenName(a, b) {
  if (a.userType !== b.userType) return a.userType - b.userType;
  const nameA = typeof a.name === "string" ? a.name : null;
  const nameB = typeof b.name === "string" ? b.name : null;
  if (nameA !== nameB) {
    if (nameA === null) return -1;
    if (nameB === null) return 1;
    return nameA < nameB ? -1 : 1;
  }
  return a._id < b._id ? -1 : a._id > b._id ? 1 : 0;
}

/** The `$project` of the backend: role from the roles collection, company from the Company document or its owner. */
function view(db, account) {
  const roles = [...(db.roles ?? []), ...(db.accountExtras?.companyRoles ?? [])];
  const role = account.roleId ? roles.find((entry) => entry._id === account.roleId) : null;
  const roleName = role ? (role.roleName ?? role.name ?? "") : "";
  const companyUserId = account.userType === UserType.COMPANY ? account._id : (account.companyId ?? null);
  let company = null;
  if (companyUserId) {
    const profile = db.companyDetails?.[companyUserId];
    const owner = db.users.find((user) => user._id === companyUserId);
    company = { _id: companyUserId, name: profile?.companyName ?? owner?.name ?? null };
  }
  const row = {
    _id: account._id,
    name: account.name,
    email: account.email,
    mobile: account.mobile,
    profileImage: account.profileImage ?? null,
    userType: account.userType,
    isActive: account.isActive,
    lastLogin: account.lastLogin ?? null,
    createdAt: account.createdAt,
    // A role made without a name (add-sub-admin without a role) has no `roleName` field.
    role: role ? (roleName ? { _id: role._id, roleName } : { _id: role._id }) : null,
    company,
  };
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined));
}

const routes = [
  {
    method: "GET",
    path: "/user/all-accounts",
    // Any valid token gets past the token check; the role check below answers like JwtAuth([ADMIN]).
    auth: LISTED_TYPES,
    handler(ctx) {
      if (ctx.user.userType !== UserType.ADMIN) {
        fail(406, `Access denied. Required roles: [ADMIN], but your role is: ${TYPE_NAMES[ctx.user.userType]}`);
      }
      const page = positiveInt(ctx.query.page, 1);
      const limit = Math.min(positiveInt(ctx.query.limit, DEFAULT_LIMIT), MAX_LIMIT);
      const rows = allAccounts(ctx.db).filter(matcher(ctx.query)).sort(byTypeThenName);
      return {
        data: rows.slice((page - 1) * limit, page * limit).map((account) => view(ctx.db, account)),
        meta: { total: rows.length, page, limit },
      };
    },
  },
  {
    method: "DELETE",
    path: "/user/all-accounts/delete",
    auth: LISTED_TYPES,
    handler(ctx) {
      if (ctx.user.userType !== UserType.ADMIN) {
        fail(406, `Access denied. Required roles: [ADMIN], but your role is: ${TYPE_NAMES[ctx.user.userType]}`);
      }
      const id = String(ctx.query.userId ?? "");
      if (!OBJECT_ID.test(id)) fail(422, ctx.t("company.Invalid_user_id"));
      if (id === ctx.user._id) fail(403, ctx.t("user.cannot_delete_platform_admin"));
      const account = sourceAccount(ctx.db, id);
      if (!account || account.isDeleted !== 0) fail(404, ctx.t("user.user_not_found"));
      // accountRemovalPlan: the platform admin never, company owners with their company only.
      if (account.userType === UserType.ADMIN) fail(403, ctx.t("user.cannot_delete_platform_admin"));
      if (account.userType === UserType.COMPANY) fail(403, ctx.t("user.delete_company_from_companies"));
      // accountRemovalService: the same refusals as the company's own Delete.
      if (account.userType === UserType.GUARD && hasActiveSchedule(ctx.db, (row) => row.assigneeId === id)) {
        fail(400, ctx.t("guard.Cannot_delete_guard_with_active_schedules"));
      }
      if (account.userType === UserType.SITE_MANAGEMENT) {
        if (hasActiveSchedule(ctx.db, (row) => row.siteManagementId === id)) fail(400, ctx.t("site.Cannot_delete_site_with_active_schedules"));
        if (ctx.db.guards.some((guard) => guard.isDeleted === 0 && (guard.guard?.siteManagementId ?? guard.siteManagementId) === id)) {
          fail(400, ctx.t("site.Cannot_delete_site_assigned_to_guard"));
        }
      }
      account.isDeleted = 1;
      ctx.state.sessions.delete(id);
      return { message: ctx.t("user.admin_account_deleted") };
    },
  },
];

/** The stored account itself (not a copy), from whichever list the practice server keeps it in. */
function sourceAccount(db, id) {
  const extras = db.accountExtras ?? {};
  const lists = [db.users, extras.companyStaff ?? [], db.guards, db.sites, db.siteSupervisors];
  for (const list of lists) {
    const found = list.find((account) => account._id === id);
    if (found) return found;
  }
  return null;
}

/** A schedule still running or still to come (not cancelled, not deleted). */
function hasActiveSchedule(db, matches) {
  const today = new Date().toISOString().slice(0, 10);
  return (db.companyTime?.schedules ?? []).some(
    (row) => matches(row) && row.isDeleted === 0 && row.isCancel === 1 && String(row.toDate).slice(0, 10) >= today,
  );
}

export default routes;
