/**
 * /company/*, and the read-only employee and site lists an admin opens from a company
 * (/gaurd/guard-list, /gaurd/get-guard-types, /gaurd/get-guard, /site/site-list, /site/get-site).
 * Same paths, permission keys, answers and quirks as the backend controllers:
 * - the list has no company-name search and builds an unescaped pattern (a bad pattern is a 500);
 * - an update changes the package only after the current one has ended, rewrites the revenue row
 *   otherwise, and turns off the newest extra employees and sites when the package limit is lower.
 */
import { fail, UserType } from "../lib/helpers.mjs";

const ADMINS = [UserType.ADMIN, UserType.SUB_ADMIN];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const PERSON_NAME = /^(?=.*\p{L})[\p{L}\p{M}\s]+$/u;
const COMPANY_NAME = /^(?=.*\p{L})[\p{L}\p{M}0-9\s.&'\-()]+$/u;
const PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+\d{1,4}\s?\d{6,15}$/;

/** Applies the one-off patches (fields the practice company account lacks) and fills defaults. */
export function companyDb(db) {
  if (db.companyPatches) {
    for (const [id, patch] of Object.entries(db.companyPatches)) {
      const user = db.users.find((entry) => entry._id === id);
      if (user) Object.assign(user, patch);
    }
    delete db.companyPatches;
  }
  db.companyDetails ??= {};
  db.packageSummaries ??= [];
  db.guards ??= [];
  db.sites ??= [];
  db.guardTypes ??= [];
  db.siteSupervisors ??= [];
  db.packages ??= [];
  return db;
}

export const liveCompanies = (db) =>
  companyDb(db).users.filter((user) => user.userType === UserType.COMPANY && user.isDeleted === 0);

/** `new RegExp(search, "i")` like Mongo's $regex; an invalid pattern fails the request with 500. */
export function pattern(search) {
  try {
    return new RegExp(search, "i");
  } catch (error) {
    return fail(500, `Regular expression is invalid: ${error.message}`);
  }
}

export function paging(query, rows) {
  const page = Number.parseInt(query.page, 10);
  const limit = Number.parseInt(query.limit, 10);
  const data = page && limit ? rows.slice((page - 1) * limit, page * limit) : rows;
  return { data, meta: { total: rows.length, page: page || 1, limit: limit || rows.length } };
}

const newest = (a, b) =>
  String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id));

function companyRow(db, user) {
  const details = db.companyDetails[user._id] ?? {};
  const pkg = db.packages.find((entry) => entry._id === user.packageId);
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    isActive: user.isActive,
    expiryDate: user.expiryDate ?? null,
    guardLimit: user.guardLimit ?? null,
    siteLimit: user.siteLimit ?? null,
    profileImage: user.profileImage ?? "",
    ...(details.companyName !== undefined ? { cmpName: details.companyName } : {}),
    ...(details.attendanceTimezone !== undefined ? { attendanceTimezone: details.attendanceTimezone } : {}),
    packageId: pkg
      ? { _id: pkg._id, title: pkg.title, amount: pkg.amount, guardLimit: pkg.guardLimit, siteLimit: pkg.siteLimit }
      : {},
  };
}

const validZone = (zone) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** Today in Kuwait as YYYY-MM-DD (the practice server's "server time"). */
const kuwaitDay = (date) => new Date(date.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

/** companyValidator / updatedcompanyValidator: 422 with every field's first message. */
function validateCompany(ctx, { editing }) {
  const body = ctx.body;
  const errors = {};
  const set = (field, key) => {
    if (!errors[field]) errors[field] = ctx.t(key);
  };
  const others = ctx.db.users.filter((user) => user.isDeleted === 0 && (!editing || user._id !== body.userId));

  if (!OBJECT_ID.test(String(body.packageId ?? ""))) set("packageId", "company.package_not_found");
  if (body.profileImage && (String(body.profileImage).includes("..") || String(body.profileImage).startsWith("/"))) {
    set("profileImage", "error.internal_server_error");
  }
  const name = typeof body.name === "string" ? body.name : "";
  if (!name) set("name", "validation.name_required");
  else if (name.length < 2) set("name", "validation.name_min");
  else if (name.length > 100) set("name", "validation.name_max");
  else if (!PERSON_NAME.test(name)) set("name", "validation.name_no_special_characters");

  const cmpName = typeof body.cmpName === "string" ? body.cmpName.trim() : "";
  if (!cmpName) set("cmpName", "validation.companyName_required");
  else if (cmpName.length < 2) set("cmpName", "validation.companyName_min_length");
  else if (cmpName.length > 100) set("cmpName", "validation.companyName_max_length");
  else if (!COMPANY_NAME.test(cmpName)) set("cmpName", "validation.companyName_invalid");

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email) set("email", "validation.email_required");
  else if (!EMAIL.test(email)) set("email", "validation.email_invalid");
  else if (email.length > 100) set("email", "validation.email_max");
  else if (others.some((user) => String(user.email).toLowerCase() === email.toLowerCase()))
    set("email", "validation.email_already_exist");

  if (!editing) {
    const password = typeof body.password === "string" ? body.password : "";
    if (!password) set("password", "validation.password_required");
    else if (!PASSWORD.test(password)) set("password", "validation.password_complexity");
  }

  const mobile = typeof body.mobile === "string" ? body.mobile : "";
  if (!mobile) set("mobile", "validation.phone_required");
  else if (mobile.length < 8) set("mobile", "validation.phone_min");
  else if (mobile.length > 20) set("mobile", "validation.phone_max");
  else if (others.some((user) => user.mobile === mobile)) set("mobile", "validation.mobile_already_exist");
  else if (!PHONE.test(mobile.trim())) set("mobile", "validation.mobile_invalid");

  if (!body.expiryDate) set("expiryDate", "validation.expiry_date_required");
  else if (Number.isNaN(Date.parse(body.expiryDate))) set("expiryDate", "validation.expiry_date_required");
  if (
    body.attendanceTimezone !== undefined &&
    body.attendanceTimezone !== null &&
    !validZone(body.attendanceTimezone)
  ) {
    set("attendanceTimezone", "validation.timezone_invalid");
  }
  if (Object.keys(errors).length > 0) fail(422, errors);
}

function signOutCompany(ctx, companyId) {
  const ids = [companyId, ...ctx.db.users.filter((user) => user.companyId === companyId).map((user) => user._id)];
  for (const id of ids) ctx.state.sessions.delete(id);
}

const companyRoute = (method, path, permissions, handler) => ({
  method,
  path,
  auth: [...ADMINS, UserType.COMPANY],
  permissions: { [UserType.SUB_ADMIN]: permissions },
  handler,
});

function findCompany(ctx, id) {
  if (!id || !OBJECT_ID.test(id)) fail(422, ctx.t("company.Invalid_user_id"));
  const company = ctx.db.users.find((user) => user._id === id);
  if (!company) fail(404, ctx.t("company.Company_not_found"));
  return company;
}

/** Turns off the newest active users of a type beyond `keep`, like updateCompany. */
function deactivateExtra(list, companyId, keep) {
  const active = list
    .filter((entry) => entry.companyId === companyId && entry.isActive === 1 && entry.isDeleted === 0)
    .sort(newest);
  for (const entry of active.slice(keep)) entry.isActive = 2;
}

/**
 * The practice companies' photos (`profile/company_<n>.png` and their thumbnails): a simple shield
 * picture, so lists and pages show real images. Uploaded files have other names and are served by
 * upload.mjs.
 */
const LOGO_COLOURS = ["#1f4e79", "#7a3e00", "#2e6b30", "#5b2a86", "#8a1c2b", "#00606b", "#4a4a4a", "#6b5a00"];
function logoSvg(number) {
  const colour = LOGO_COLOURS[number % LOGO_COLOURS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="${colour}"/><path d="M128 44 200 74v54c0 44-30 74-72 88-42-14-72-44-72-88V74z" fill="#ffffff" fill-opacity="0.92"/><path d="M128 76 172 94v34c0 27-18 46-44 55-26-9-44-28-44-55V94z" fill="${colour}"/></svg>`;
}
function servePracticeLogo({ res, url, method }) {
  const match = /company_(\d+)\.\w+$/.exec(url.pathname);
  if (!match || (method !== "GET" && method !== "HEAD")) {
    res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
    res.end();
    return;
  }
  const body = Buffer.from(logoSvg(Number(match[1])));
  res.writeHead(200, { "Content-Type": "image/svg+xml", "Content-Length": body.length, "Access-Control-Allow-Origin": "*" });
  res.end(method === "HEAD" ? undefined : body);
}

const routes = [
  { prefix: "/__s3/profile/company_", handler: servePracticeLogo },
  { prefix: "/__s3/profile/thumbnail/company_", handler: servePracticeLogo },
  companyRoute("GET", "/company/get-company", ["company_list"], (ctx) => {
    const { db, query } = ctx;
    let rows = liveCompanies(db);
    if (ctx.user.userType === UserType.COMPANY) rows = rows.filter((user) => user._id === ctx.user._id);
    const search = String(query.search ?? "").trim();
    if (search) {
      const regex = pattern(search);
      rows = rows.filter((user) => regex.test(user.name) || regex.test(user.email) || regex.test(user.mobile));
    }
    const isActive = Number.parseInt(query.isActive, 10);
    if ([1, 2].includes(isActive)) rows = rows.filter((user) => user.isActive === isActive);
    const { data, meta } = paging(query, [...rows].sort(newest));
    return { data: data.map((user) => companyRow(db, user)), meta };
  }),

  companyRoute("POST", "/company/create-company", ["company_list", "company_add"], (ctx) => {
    const db = companyDb(ctx.db);
    validateCompany(ctx, { editing: false });
    const body = ctx.body;
    const pkg = db.packages.find((entry) => entry._id === body.packageId);
    if (!pkg) fail(400, ctx.t("error.package_not_found"));
    if (kuwaitDay(new Date(body.expiryDate)) <= kuwaitDay(new Date()))
      fail(400, ctx.t("error.expiry_date_must_be_future"));
    const id = `66c1${Date.now().toString(16).padStart(20, "0")}`.slice(0, 24);
    const createdAt = new Date().toISOString();
    db.users.push({
      _id: id,
      name: body.name,
      email: String(body.email).trim(),
      mobile: body.mobile,
      password: body.password,
      userType: UserType.COMPANY,
      isActive: 1,
      isDeleted: 0,
      roleId: null,
      google2faStatus: 2,
      google2faSecret: "",
      language: "en",
      notificationCount: 0,
      profileImage: body.profileImage || "",
      packageId: pkg._id,
      guardLimit: pkg.guardLimit,
      siteLimit: pkg.siteLimit,
      expiryDate: new Date(body.expiryDate).toISOString(),
      createdAt,
    });
    db.packageSummaries.push({
      _id: `66d1${id.slice(4)}`,
      company: id,
      package: pkg._id,
      amount: pkg.amount,
      createdAt,
    });
    db.companyDetails[id] = { companyName: body.cmpName, attendanceTimezone: body.attendanceTimezone || "UTC" };
    return { message: "company.Company_created" };
  }),

  companyRoute("PUT", "/company/update-company", ["company_list", "company_update"], (ctx) => {
    const db = companyDb(ctx.db);
    validateCompany(ctx, { editing: true });
    const body = ctx.body;
    const pkg = db.packages.find((entry) => entry._id === body.packageId);
    if (!pkg && body.packageId) fail(400, ctx.t("company.package_not_found"));
    const company = findCompany(ctx, body.userId);
    const originalEmail = company.email;
    const originalMobile = company.mobile;
    if (body.packageId) {
      if (!body.expiryDate) fail(400, ctx.t("company.expiry_date_required_for_package_change"));
      const provided = new Date(body.expiryDate);
      const oldGuardLimit = company.guardLimit || 0;
      const oldSiteLimit = company.siteLimit || 0;
      if (Date.now() > Date.parse(company.expiryDate)) {
        company.packageId = body.packageId;
        company.expiryDate = provided.toISOString();
        company.siteLimit = pkg.siteLimit;
        company.guardLimit = pkg.guardLimit;
      }
      // (The backend's "today or later" check compares a string with a date and never fires.)
      if (Date.parse(company.expiryDate) < provided.getTime()) {
        db.packageSummaries.push({
          _id: `66d2${Date.now().toString(16).padStart(20, "0")}`.slice(0, 24),
          company: company._id,
          package: body.packageId,
          amount: pkg.amount,
          createdAt: new Date().toISOString(),
        });
      } else {
        const summary = db.packageSummaries.find((entry) => entry.company === company._id);
        if (summary) Object.assign(summary, { amount: pkg.amount, package: body.packageId });
      }
      if (oldGuardLimit > pkg.guardLimit) deactivateExtra(db.guards, company._id, pkg.guardLimit);
      if (oldSiteLimit > pkg.siteLimit) deactivateExtra(db.sites, company._id, pkg.siteLimit);
    }
    company.name = body.name?.trim() || company.name.trim();
    company.email = body.email || company.email;
    company.mobile = body.mobile || company.mobile;
    if (body.profileImage !== undefined) company.profileImage = body.profileImage || null;
    if (body.password) company.password = body.password;
    if ((body.mobile && body.mobile !== originalMobile) || (body.email && body.email !== originalEmail)) {
      ctx.state.sessions.delete(company._id);
    }
    const details = db.companyDetails[company._id] ?? {};
    db.companyDetails[company._id] = {
      ...details,
      companyName: body.cmpName,
      ...(body.attendanceTimezone !== undefined ? { attendanceTimezone: body.attendanceTimezone } : {}),
    };
    return { message: "company.Company_updated" };
  }),

  companyRoute("DELETE", "/company/delete-company", ["company_list", "company_delete"], (ctx) => {
    const db = companyDb(ctx.db);
    const company = findCompany(ctx, String(ctx.query.userId ?? ""));
    company.isDeleted = 1;
    for (const list of [db.users, db.guards, db.sites, db.siteSupervisors]) {
      for (const entry of list) if (entry.companyId === company._id) entry.isDeleted = 1;
    }
    signOutCompany(ctx, company._id);
    return { message: "company.Company_deleted" };
  }),

  companyRoute("PATCH", "/company/update-status", ["company_list", "company_update"], (ctx) => {
    companyDb(ctx.db);
    const company = findCompany(ctx, String(ctx.query.userId ?? ""));
    company.isActive = company.isActive === 1 ? 2 : 1;
    if (company.isActive === 2) {
      signOutCompany(ctx, company._id);
      return { message: "company.Company_deactivated_successfully" };
    }
    return { message: "company.Company_activated_successfully" };
  }),

  {
    method: "GET",
    path: "/company/get-time-zone",
    handler() {
      return { data: Intl.supportedValuesOf("timeZone") };
    },
  },

  /* ------------------------------------------------------------------------------------------ */
  /* Employees and sites of a company (read only for the admin)                                 */
  /* ------------------------------------------------------------------------------------------ */
  {
    method: "GET",
    path: "/gaurd/guard-list",
    auth: [...ADMINS, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
    permissions: { [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"] },
    handler(ctx) {
      const db = companyDb(ctx.db);
      const { query } = ctx;
      const companyId = String(query.companyId ?? "").trim() || ctx.user.companyId || ctx.user._id;
      let rows = db.guards.filter((guard) => guard.companyId === companyId && guard.isDeleted === 0);
      const search = String(query.search ?? "").trim();
      if (search) {
        const regex = pattern(search);
        rows = rows.filter(
          (guard) =>
            regex.test(guard.name) ||
            regex.test(guard.email) ||
            regex.test(guard.mobile) ||
            regex.test(guard.guard.guardNumber),
        );
      }
      if (query.isActive === "1" || query.isActive === "2")
        rows = rows.filter((guard) => guard.isActive === Number(query.isActive));
      if (OBJECT_ID.test(String(query.guardTypeId ?? "")))
        rows = rows.filter((guard) => guard.guardType?._id === query.guardTypeId);
      if (OBJECT_ID.test(String(query.siteId ?? "")))
        rows = rows.filter((guard) => guard.siteDetails?._id === query.siteId);
      if (query.isExpire == "1") rows = rows.filter((guard) => guard.isDocumentExpired);
      const { data, meta } = paging(query, [...rows].sort(newest));
      return {
        data: data.map((guard) => ({
          _id: guard._id,
          name: guard.name,
          email: guard.email,
          mobile: guard.mobile,
          profileImage: guard.profileImage,
          address: guard.address,
          isActive: guard.isActive,
          createdAt: guard.createdAt,
          guard: {
            gender: guard.guard.gender,
            dateOfBirth: guard.guard.dateOfBirth,
            joinDate: guard.guard.joinDate,
            guardNumber: guard.guard.guardNumber,
            civilIdExpiryDate: guard.guard.civilIdExpiryDate,
            passportExpiryDate: guard.guard.passportExpiryDate,
            drivingLicenceExpiryDate: guard.guard.drivingLicenceExpiryDate,
          },
          isDocumentExpired: guard.isDocumentExpired,
          guardType: guard.guardType,
          siteDetails: guard.siteDetails ? { _id: guard.siteDetails._id, name: guard.siteDetails.name } : null,
        })),
        meta,
      };
    },
  },
  {
    method: "GET",
    path: "/gaurd/get-guard-types",
    auth: [
      ...ADMINS,
      UserType.COMPANY_ROLE,
      UserType.COMPANY,
      UserType.GUARD,
      UserType.SITE_MANAGEMENT,
      UserType.SITE_SUPERVISOR,
    ],
    permissions: { [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"] },
    handler(ctx) {
      const db = companyDb(ctx.db);
      const { query } = ctx;
      const companyId = String(query.companyId ?? "").trim() || ctx.user.companyId || ctx.user._id;
      let rows = db.guardTypes.filter((type) => type.companyId === companyId && type.isDeleted === 0);
      const search = String(query.search ?? "").trim();
      if (search) {
        const regex = pattern(search);
        rows = rows.filter((type) => regex.test(type.title));
      }
      if (query.isActive === "1" || query.isActive === "2")
        rows = rows.filter((type) => type.isActive === Number(query.isActive));
      const { data, meta } = paging(query, rows);
      return { data: data.map(({ _id, title, isActive }) => ({ _id, title, isActive })), meta };
    },
  },
  {
    method: "GET",
    path: "/gaurd/get-guard",
    auth: [...ADMINS, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
    permissions: { [UserType.SUB_ADMIN]: ["company_list", "company_guard_list", "company_guard_view"] },
    handler(ctx) {
      const db = companyDb(ctx.db);
      const guard = db.guards.find((entry) => entry._id === ctx.query.guardId && entry.isDeleted === 0);
      if (!guard) fail(404, ctx.t("guard.Guard_not_found"));
      const { companyId, userType, isDeleted, ...rest } = guard;
      void companyId;
      void userType;
      void isDeleted;
      return { data: rest };
    },
  },
  {
    method: "GET",
    path: "/site/site-list",
    auth: [...ADMINS, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR],
    permissions: { [UserType.SUB_ADMIN]: ["company_list", "company_site_list"] },
    handler(ctx) {
      const db = companyDb(ctx.db);
      const { query } = ctx;
      const companyId = String(query.companyId ?? "").trim() || ctx.user.companyId || ctx.user._id;
      let rows = db.sites.filter((site) => site.companyId === companyId && site.isDeleted === 0);
      const search = String(query.search ?? "").trim();
      if (search) {
        const regex = pattern(search);
        rows = rows.filter(
          (site) =>
            regex.test(site.name) ||
            regex.test(site.email) ||
            regex.test(site.mobile) ||
            regex.test(site.address?.fullAddress ?? "") ||
            regex.test(site.address?.city ?? ""),
        );
      }
      if (query.isActive === "1" || query.isActive === "2")
        rows = rows.filter((site) => site.isActive === Number(query.isActive));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return {
        data: data.map((site) => ({
          _id: site._id,
          name: site.name,
          email: site.email,
          mobile: site.mobile,
          profileImage: site.profileImage,
          address: site.address,
          location: site.location,
          allowedRadius: site.allowedRadius,
          isActive: site.isActive,
          createdAt: site.createdAt,
        })),
        meta,
      };
    },
  },
  {
    method: "GET",
    path: "/site/get-site",
    auth: [...ADMINS, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
    permissions: { [UserType.SUB_ADMIN]: ["company_list", "company_site_list", "company_site_view"] },
    handler(ctx) {
      const db = companyDb(ctx.db);
      if (!OBJECT_ID.test(String(ctx.query.siteId ?? ""))) fail(400, ctx.t("site.Site_not_found"));
      const site = db.sites.find((entry) => entry._id === ctx.query.siteId && entry.isDeleted === 0);
      if (!site) fail(404, ctx.t("site.Site_not_found"));
      const { companyId, userType, isDeleted, ...rest } = site;
      void companyId;
      void userType;
      void isDeleted;
      return { data: rest };
    },
  },
];

export default routes;
