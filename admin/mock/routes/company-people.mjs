/**
 * People and sites for the Company and Site panels on the practice server (batch C2), like the
 * backend's guard, guardType, site, siteSupervisor, role, permission, countries and leave-policy
 * controllers: same paths, permission keys, answers and quirks.
 * - status endpoints FLIP the state (the backend's toggles); turning off or deleting signs out;
 * - list searches build an unescaped pattern (a bad pattern is a 500);
 * - `/gaurd/:id/...` paths have an id in them: they are prefix routes (`/gaurd/0` … `/gaurd/9`;
 *   every practice id starts with a digit, the word routes such as /gaurd/add-guard never do).
 * Company roles and staff (`/role/*`, `/permission/list`) are answered here for company accounts:
 * team.mjs (the Admin's) hands them over with `withCompanyRoles`.
 */
import { randomBytes } from "node:crypto";

import seed from "../data/company-people.mjs";
import { open, seal } from "../lib/envelope.mjs";
import { allPeople, fail, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import baseRoutes, { companyDb, paging, pattern } from "./companies.mjs";

const { COMPANY, COMPANY_ROLE, SITE_MANAGEMENT } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const PERSON_NAME = /^(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;
const SITE_NAME = /^[\p{L}\p{M}0-9\s_-]+$/u;
const ROLE_NAME = /^[\p{L}\p{M}0-9\s]+$/u;
const PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Practice ids start with a digit, so the `/gaurd/<id>/…` prefix routes never catch a word route. */
const newId = () => `6${randomBytes(12).toString("hex").slice(1)}`;
const nowIso = () => new Date().toISOString();
const newestFirst = (a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")) || String(b._id).localeCompare(String(a._id));
const companyOf = (user) => (user.userType === COMPANY ? user._id : user.companyId);
const text = (value) => (typeof value === "string" ? value.trim() : "");
const signOut = (ctx, id) => ctx.state.sessions.delete(id);
const omit = (row, keys) => Object.fromEntries(Object.entries(row).filter(([key]) => !keys.includes(key)));

function db(ctx) {
  const data = companyDb(ctx.db);
  data.companyPeople ??= { leavePolicies: [], leaveTaken: {}, countries: [], states: [], cities: [] };
  data.companyShell ??= {};
  data.companyShell.siteSupervisors ??= [];
  data.companyShell.staff ??= [];
  return data;
}

/** Company staff: the practice data keeps this area's in `companyShell.staff`, other areas' in `users`. */
const staffOf = (data) => [...data.users, ...(data.companyShell?.staff ?? [])];

const supervisorsOf = (data) => [...data.siteSupervisors, ...data.companyShell.siteSupervisors];

function search(query) {
  const value = String(query.search ?? "").trim();
  return value ? pattern(value) : null;
}

function page(query, rows) {
  return paging(query, [...rows].sort(newestFirst));
}

/** 422 with a field map, like the validators. */
function fieldErrors(problems) {
  if (Object.keys(problems).length > 0) fail(422, problems);
}

/** Email and mobile are unique across every account (case-insensitive), as the backend checks. */
function contactProblems(ctx, data, { email, mobile }, ownId, problems) {
  const others = allPeople(data).filter((person) => person.isDeleted === 0 && person._id !== ownId);
  if (email && others.some((person) => String(person.email ?? "").toLowerCase() === email.toLowerCase())) problems.email = ctx.t("guard.email_already_exists");
  if (mobile && others.some((person) => String(person.mobile ?? "") === mobile)) problems.mobile = ctx.t("guard.mobile_already_exists");
}

function placeIds(data, body) {
  const countryOk = data.companyPeople.countries.some((entry) => entry._id === body.countryId);
  return countryOk;
}

/* --------------------------------------------- people --------------------------------------------- */

/** guardValidator / siteSupervisorValidator (the parts the forms send). */
function personProblems(ctx, data, body, { kind, mode, ownId }) {
  const problems = {};
  const name = text(body.name);
  if (!name) problems.name = ctx.t("validation.field_required");
  else if (name.length < 2 || name.length > 50 || !PERSON_NAME.test(name)) problems.name = ctx.t("validation.invalid_value");
  const email = text(body.email);
  const mobile = text(body.mobile);
  if (!email && !mobile) problems.email = ctx.t("validation.field_required");
  if (email && !EMAIL.test(email)) problems.email = ctx.t("validation.invalid_value");
  if (mobile && (mobile.length < 8 || mobile.length > 20)) problems.mobile = ctx.t("validation.invalid_value");
  contactProblems(ctx, data, { email, mobile }, ownId, problems);
  if (mode === "add" && !PASSWORD.test(String(body.password ?? ""))) problems.password = ctx.t("validation.password_complexity");
  if (!["male", "female", "other"].includes(body.gender)) problems.gender = ctx.t("validation.field_required");
  if (!text(body.dateOfBirth)) problems.dateOfBirth = ctx.t("validation.field_required");
  if (!data.companyPeople.countries.some((entry) => entry._id === body.nationality)) problems.nationality = ctx.t("validation.field_required");
  if (!text(body.joinDate)) problems.joinDate = ctx.t("validation.field_required");
  if (!text(body.address)) problems.address = ctx.t("validation.field_required");
  if (!placeIds(data, body)) problems.countryId = ctx.t("validation.field_required");
  if (!text(body.civilId) && !text(body.passportNumber)) problems.civilId = ctx.t("validation.field_required");
  const policy = data.companyPeople.leavePolicies.find((entry) => entry._id === body.leavePolicyId && entry.companyId === companyOf(ctx.user));
  if (!policy || policy.usableFor !== (kind === "employee" ? 1 : 2)) problems.leavePolicyId = ctx.t("leave.policy_not_found");
  if (kind === "employee") {
    const type = data.guardTypes.find((entry) => entry._id === body.guardType && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
    if (!type || type.isActive !== 1) problems.guardType = ctx.t("guardType.not_found");
    const number = text(body.guardNumber);
    if (number && data.guards.some((guard) => guard.isDeleted === 0 && guard._id !== ownId && guard.companyId === companyOf(ctx.user) && guard.guard?.guardNumber === number)) {
      problems.guardNumber = ctx.t("guard.guard_number_exists");
    }
  } else {
    const ids = Array.isArray(body.siteManagementIds) ? body.siteManagementIds : [];
    if (ids.length === 0 || ids.some((id) => !data.sites.some((site) => site._id === id && site.companyId === companyOf(ctx.user) && site.isDeleted === 0))) {
      problems.siteManagementIds = ctx.t("validation.field_required");
    }
  }
  fieldErrors(problems);
  return { name, email, mobile, policy };
}

/** The stored person from a form body (the backend copies the same fields). */
function personFields(data, body, kind, policy) {
  const nationality = data.companyPeople.countries.find((entry) => entry._id === body.nationality);
  const inner = {
    gender: body.gender,
    dateOfBirth: body.dateOfBirth,
    height: body.height ?? "",
    weight: body.weight ?? "",
    nationality: body.nationality,
    joinDate: body.joinDate,
    weekOffDays: Array.isArray(body.weekOffDays) ? body.weekOffDays : [],
    qualification: body.qualification ?? "",
    experience: body.experience ?? null,
    notes: body.notes ?? "",
    civilId: body.civilId ?? "",
    civilIdExpiryDate: body.civilIdExpiryDate ?? null,
    passportNumber: body.passportNumber ?? "",
    passportExpiryDate: body.passportExpiryDate ?? null,
    drivingLicence: body.drivingLicence ?? "",
    drivingLicenceExpiryDate: body.drivingLicenceExpiryDate ?? null,
    isPresentSameAsPermanent: body.isPresentSameAsPermanent === true,
    presentAddress: body.presentAddress ?? {},
    leavePolicyId: policy._id,
  };
  const expired = [inner.civilIdExpiryDate, inner.passportExpiryDate, inner.drivingLicenceExpiryDate].some((day) => day && Date.parse(day) < Date.now());
  return {
    fields: {
      name: text(body.name),
      email: text(body.email),
      mobile: text(body.mobile),
      address: { fullAddress: text(body.address), country: body.country ?? "", state: body.state ?? "", city: body.city ?? "" },
      countryId: body.countryId,
      stateId: body.stateId ?? null,
      cityId: body.cityId ?? null,
      presentAddressCountryId: body.presentAddressCountryId ?? null,
      presentAddressStateId: body.presentAddressStateId ?? null,
      presentAddressCityId: body.presentAddressCityId ?? null,
      permanentAddressLocation: { country: body.country ?? "", state: body.state ?? "", city: body.city ?? "" },
      presentAddressLocation: { country: body.presentAddress?.country ?? "", state: body.presentAddress?.state ?? "", city: body.presentAddress?.city ?? "" },
      nationalityDisplay: nationality?.nationality ?? "",
      isDocumentExpired: expired,
      ...(body.profileImage !== undefined ? { profileImage: body.profileImage ?? "" } : {}),
    },
    inner,
    policyRef: { _id: policy._id, policyName: policy.policyName },
    kind,
  };
}

function documentsAfter(current, added, removed) {
  const kept = (current ?? []).filter((file) => !(removed ?? []).includes(file._id) && !(removed ?? []).includes(file.fileUrl));
  const fresh = (Array.isArray(added) ? added : []).map((file) => ({ _id: newId(), fileUrl: file.fileUrl ?? file.fileKey ?? file.key ?? "", name: file.name ?? file.fileName ?? "File" }));
  return [...kept, ...fresh.filter((file) => file.fileUrl)].slice(0, 5);
}

function findGuard(ctx, data, id) {
  const guard = data.guards.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
  if (!guard) fail(404, ctx.t("guard.Guard_not_found"));
  return guard;
}

function findSupervisor(ctx, data, id) {
  const person = supervisorsOf(data).find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
  if (!person) fail(404, ctx.t("siteSupervisor.not_found"));
  if (ctx.user.userType === SITE_MANAGEMENT && !(person.supervisor?.siteManagementIds ?? []).includes(ctx.user._id)) fail(404, ctx.t("siteSupervisor.not_found"));
  return person;
}

function supervisorSites(data, person) {
  const ids = person.supervisor?.siteManagementIds ?? [];
  return ids.map((id) => data.sites.find((site) => site._id === id)).filter(Boolean).map((site) => ({ _id: site._id, name: site.name, isActive: site.isActive }));
}

/* ------------------------------------------ leave policies ----------------------------------------- */

function balancesOf(data, guard) {
  const policy = data.companyPeople.leavePolicies.find((entry) => entry._id === guard.guard?.leavePolicyId);
  if (!policy) return { assignment: null, leaveBalances: [] };
  const taken = data.companyPeople.leaveTaken[guard._id] ?? {};
  const overrides = guard.leaveOverrides ?? {};
  return {
    assignment: { policyName: policy.policyName, effectiveFrom: guard.guard?.joinDate ?? null },
    leaveBalances: policy.leaveTypes.map((type) => {
      const allocatedDays = overrides[type.leaveCode] ?? type.days;
      const takenDays = Math.min(taken[type.leaveCode] ?? 0, allocatedDays);
      return { leaveCode: type.leaveCode, leaveName: type.leaveName, allocatedDays, takenDays, remainingDays: allocatedDays - takenDays };
    }),
  };
}

const summary = (balances) =>
  balances.leaveBalances.map((row) => ({ leaveCode: row.leaveCode, leaveName: row.leaveName, allocated: row.allocatedDays, taken: row.takenDays, remaining: row.remainingDays }));

/* ------------------------------------------ dynamic routes ----------------------------------------- */

function translate(lang) {
  const table = { ...seed.messages.en, ...(lang === "ar" ? seed.messages.ar : {}) };
  return (key) => String(table[key] ?? key);
}

function signedIn({ req, state, env }, route, query) {
  const header = String(req.headers.authorization ?? "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = token ? verifyToken(token, env.MOCK_JWT_ACCESS_SECRET) : null;
  if (!payload?.id || !(state.sessions.get(payload.id) ?? []).some((entry) => entry.accessToken === token)) {
    state.stats.unauthorized = (state.stats.unauthorized ?? 0) + 1;
    throw new HttpError(401, "Invalid token.");
  }
  const user = allPeople(state.db).find((entry) => entry._id === payload.id && entry.isDeleted === 0);
  if (!user) throw new HttpError(404, "User not found.");
  if (user.isActive !== 1) throw new HttpError(401, "Your account is inactive.");
  if (!route.auth.includes(user.userType)) throw new HttpError(406, `Access denied. Required roles: [${route.auth.join(", ")}]`);
  const needed = route.permissions?.[user.userType];
  if (needed && query.isPermission !== "true") {
    const role = state.db.roles.find((entry) => entry._id === user.roleId);
    if (!role) throw new HttpError(401, "Role not found.");
    if (!needed.every((name) => role.permissions.includes(name))) throw new HttpError(406, "You do not have permission to access this module.");
  }
  return user;
}

const ID = "(?<id>[a-f0-9]{24})";
const LEAVE_PERMISSIONS = { [COMPANY_ROLE]: ["employee_list", "leave_list"] };
const leaveRoutes = [
  {
    method: "GET",
    pattern: new RegExp(`^/gaurd/${ID}/leave-balances$`),
    auth: COMPANY_SIDE,
    permissions: LEAVE_PERMISSIONS,
    handler(ctx) {
      return { data: balancesOf(db(ctx), findGuard(ctx, db(ctx), ctx.params.id)) };
    },
  },
  {
    method: "GET",
    pattern: new RegExp(`^/gaurd/${ID}/leave-policy/can-change$`),
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_update"] },
    handler(ctx) {
      const guard = findGuard(ctx, db(ctx), ctx.params.id);
      // A practice rule: an employee who is turned off cannot change policy.
      return guard.isActive === 1 ? { data: { canChange: true } } : { data: { canChange: false, reason: "leave.employee_inactive" } };
    },
  },
  {
    method: "PUT",
    pattern: new RegExp(`^/gaurd/${ID}/leave-policy/change$`),
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_update"] },
    handler(ctx) {
      const data = db(ctx);
      const guard = findGuard(ctx, data, ctx.params.id);
      const next = data.companyPeople.leavePolicies.find((entry) => entry._id === ctx.body.newPolicyId && entry.companyId === companyOf(ctx.user) && entry.usableFor === 1);
      if (!next) fail(404, ctx.t("leave.policy_not_found"));
      const current = balancesOf(data, guard);
      const taken = data.companyPeople.leaveTaken[guard._id] ?? {};
      return {
        data: {
          newPolicyId: next._id,
          newPolicyName: next.policyName,
          oldLeaveSummary: summary(current),
          newLeaveSummary: next.leaveTypes.map((type) => ({
            leaveCode: type.leaveCode,
            leaveName: type.leaveName,
            allocated: type.days,
            taken: Math.min(taken[type.leaveCode] ?? 0, type.days),
            remaining: type.days - Math.min(taken[type.leaveCode] ?? 0, type.days),
          })),
        },
      };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/gaurd/${ID}/leave-policy/confirm$`),
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_update"] },
    handler(ctx) {
      const data = db(ctx);
      const guard = findGuard(ctx, data, ctx.params.id);
      const next = data.companyPeople.leavePolicies.find((entry) => entry._id === ctx.body.newPolicyId && entry.companyId === companyOf(ctx.user) && entry.usableFor === 1);
      if (!next) fail(404, ctx.t("leave.policy_not_found"));
      const overrides = {};
      for (const row of Array.isArray(ctx.body.leaveBalanceOverrides) ? ctx.body.leaveBalanceOverrides : []) {
        const days = Number(row.allocatedDays);
        if (!next.leaveTypes.some((type) => type.leaveCode === row.leaveCode) || !Number.isInteger(days) || days < 0 || days > 365) {
          fail(422, { leaveBalanceOverrides: ctx.t("validation.invalid_value") });
        }
        overrides[row.leaveCode] = days;
      }
      guard.guard.leavePolicyId = next._id;
      guard.leavePolicyDetails = { _id: next._id, policyName: next.policyName };
      guard.leaveOverrides = overrides;
      return { message: "leave.policy_changed" };
    },
  },
];

async function leaveHandler(raw) {
  const { req, res, url, method, state, env, readRaw, sendJson } = raw;
  const plain = req.headers.env === "test";
  try {
    const route = leaveRoutes.find((entry) => entry.method === method && entry.pattern.test(url.pathname));
    if (!route) {
      sendJson(res, 404, { error: `Route ${method} ${url.pathname} not found` });
      return;
    }
    const query = Object.fromEntries(url.searchParams);
    const user = signedIn(raw, route, query);
    let body = {};
    if (method !== "GET") {
      const textBody = (await readRaw(req)).toString("utf8");
      if (textBody.trim()) {
        body = JSON.parse(textBody);
        if (!plain && body && typeof body === "object" && Object.keys(body).length > 0) {
          if (typeof body.value !== "string") throw new HttpError(400, "ENCRYPT_DATA_IS_REQUIRED");
          body = open(body, env.MAHAM_REQUEST_KEY, env.MAHAM_REQUEST_IV);
        }
      }
    }
    const lang = req.headers.lang === "ar" ? "ar" : "en";
    const ctx = { query, body: body ?? {}, user, lang, t: translate(lang), state, params: route.pattern.exec(url.pathname).groups, get db() { return state.db; } };
    const result = route.handler(ctx);
    const payload = {};
    if (result?.message) payload.message = ctx.t(result.message);
    if (result?.data !== undefined) payload.data = result.data;
    sendJson(res, 200, plain ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
  } catch (error) {
    if (error instanceof HttpError) sendJson(res, error.status, { error: error.error });
    else {
      console.error("[mock]", error);
      sendJson(res, 500, { error: "Internal server error" });
    }
  }
}

/* -------------------------------------- company roles and staff -------------------------------------- */

const companyRoles = (ctx) => ctx.db.roles.filter((entry) => entry.isDeleted !== 1 && entry.companyId === companyOf(ctx.user));
const catalogue = (ctx) => ctx.db.permissions.filter((entry) => entry.type === 2 && entry.isDeleted === 0);
const roleName = (entry) => entry.name ?? entry.roleName ?? "";

function roleProblems(ctx, body, roleId) {
  const problems = {};
  const name = text(body.roleName);
  if (!name) problems.roleName = ctx.t("role.roleName_required");
  else if (!ROLE_NAME.test(name)) problems.roleName = ctx.t("role.no_special_characters");
  else if (companyRoles(ctx).some((entry) => roleName(entry) === name && entry._id !== roleId)) problems.roleName = ctx.t("role.role_name_already_exists");
  if (!Array.isArray(body.permissionIds) || body.permissionIds.length === 0) problems.permissionIds = ctx.t("role.permissionIds_required");
  fieldErrors(problems);
  const names = body.permissionIds.map((id) => catalogue(ctx).find((entry) => entry._id === id)?.permissionName);
  if (names.some((name) => !name)) fail(400, ctx.t("permission.Invalid_permission_ids"));
  return { name, names };
}

function staffProblems(ctx, body, ownId) {
  const problems = {};
  const name = text(body.name);
  if (!name) problems.name = ctx.t("role.name_required");
  else if (name.length < 2 || name.length > 50 || !PERSON_NAME.test(name)) problems.name = ctx.t("role.name_only_letters");
  const email = text(body.email);
  const mobile = typeof body.mobile === "string" ? body.mobile : "";
  const people = staffOf(db(ctx)).filter((user) => user.isDeleted === 0 && user._id !== ownId && user.userType === COMPANY_ROLE && user.companyId === companyOf(ctx.user));
  if (!email) problems.email = ctx.t("role.email_required");
  else if (!EMAIL.test(email)) problems.email = ctx.t("role.email_invalid");
  else if (people.some((user) => String(user.email ?? "").toLowerCase() === email.toLowerCase())) problems.email = ctx.t("role.email_already_exists");
  if (!mobile) problems.mobile = ctx.t("role.mobile_required");
  else if (mobile.length < 8) problems.mobile = ctx.t("role.mobile_min");
  else if (mobile.length > 20) problems.mobile = ctx.t("role.mobile_max");
  else if (people.some((user) => user.mobile === mobile)) problems.mobile = ctx.t("role.mobile_already_exists");
  if (!ownId && !PASSWORD.test(String(body.password ?? ""))) problems.password = ctx.t("validation.password_complexity");
  fieldErrors(problems);
  const role = companyRoles(ctx).find((entry) => entry._id === body.roleId);
  if (!role) fail(403, ctx.t("role.Role_not_found_or_not_owned"));
  return { name, email, mobile, role };
}

const findStaff = (ctx, id) =>
  staffOf(db(ctx)).find((user) => user._id === id && user.userType === COMPANY_ROLE && user.companyId === companyOf(ctx.user) && user.isDeleted === 0);

/** Company answers for team.mjs's /role/* and /permission/list paths. */
const companyTeam = {
  "GET /role/list": {
    permissions: ["supervisor_role_list"],
    handler(ctx) {
      const roles = companyRoles(ctx).sort(newestFirst);
      if (Number.parseInt(ctx.query.isAll, 10) === 1) {
        return { data: roles.filter((entry) => entry.status === 1).map((entry) => ({ _id: entry._id, roleName: roleName(entry) })) };
      }
      let rows = roles;
      const regex = search(ctx.query);
      if (regex) rows = rows.filter((entry) => regex.test(roleName(entry)));
      if (ctx.query.status) rows = rows.filter((entry) => entry.status === Number.parseInt(ctx.query.status, 10));
      const { data, meta } = paging(ctx.query, rows);
      return { data: data.map((entry) => ({ _id: entry._id, roleName: roleName(entry), status: entry.status })), meta };
    },
  },
  "GET /role/details": {
    handler(ctx) {
      const found = companyRoles(ctx).find((entry) => entry._id === (ctx.query.id || ctx.user.roleId));
      if (!found) return { message: "role.Role_not_found", data: { hasSubAdmin: false, allPermission: [] } };
      const permissions = found.permissions
        .map((name) => catalogue(ctx).find((entry) => entry.permissionName === name))
        .filter(Boolean)
        .map((entry) => ({ _id: entry._id, permissionName: entry.permissionName }));
      return { message: "role.Role_detail", data: { hasSubAdmin: false, allPermission: { _id: found._id, roleName: roleName(found), status: found.status, permissions } } };
    },
  },
  "POST /role/add": {
    permissions: ["supervisor_role_list", "supervisor_role_add"],
    handler(ctx) {
      const { name, names } = roleProblems(ctx, ctx.body);
      ctx.db.roles.push({ _id: newId(), name, status: 1, companyId: companyOf(ctx.user), permissions: names, createdAt: nowIso() });
      return { message: "role.role_created" };
    },
  },
  "PUT /role/edit": {
    permissions: ["supervisor_role_list", "supervisor_role_update"],
    handler(ctx) {
      const found = companyRoles(ctx).find((entry) => entry._id === ctx.body.roleId && entry.status === 1);
      if (!found) fail(422, { roleId: ctx.t("role.role_not_found") });
      const { name, names } = roleProblems(ctx, ctx.body, found._id);
      found.name = name;
      found.permissions = names;
      return { message: "role.role_updated" };
    },
  },
  "PUT /role/update-status": {
    permissions: ["supervisor_role_list", "supervisor_role_update"],
    handler(ctx) {
      const found = companyRoles(ctx).find((entry) => entry._id === ctx.query.id);
      if (!found) fail(404, ctx.t("role.Role_not_found"));
      // Everyone with the role is signed out, whether it goes off or on.
      for (const user of staffOf(db(ctx))) if (user.roleId === found._id && user.isDeleted === 0) signOut(ctx, user._id);
      found.status = found.status === 1 ? 2 : 1;
      return { message: found.status === 1 ? "role.role_activated_successfully" : "role.role_deactivated_successfully" };
    },
  },
  "DELETE /role/delete": {
    permissions: ["supervisor_role_list", "supervisor_role_delete"],
    handler(ctx) {
      const found = companyRoles(ctx).find((entry) => entry._id === ctx.query.id);
      if (!found) fail(404, ctx.t("role.Role_not_found"));
      if (staffOf(db(ctx)).some((user) => user.roleId === found._id && user.isDeleted === 0)) fail(422, ctx.t("role.role_already_assign"));
      found.isDeleted = 1;
      return { message: "role.role_deleted" };
    },
  },
  "GET /role/get-sub-admin": {
    permissions: ["supervisor_list"],
    handler(ctx) {
      let rows = staffOf(db(ctx)).filter((user) => user.userType === COMPANY_ROLE && user.companyId === companyOf(ctx.user) && user.isDeleted === 0);
      const regex = search(ctx.query);
      if (regex) rows = rows.filter((user) => [user.name, user.email, user.mobile].some((value) => regex.test(String(value ?? ""))));
      if (ctx.query.isActive === "1" || ctx.query.isActive === "2") rows = rows.filter((user) => user.isActive === Number(ctx.query.isActive));
      const { data, meta } = page({ page: ctx.query.page || 1, limit: ctx.query.limit || 10 }, rows);
      return {
        data: data.map((user) => {
          const found = ctx.db.roles.find((entry) => entry._id === user.roleId);
          return {
            _id: user._id,
            name: user.name,
            email: user.email,
            mobile: user.mobile,
            profileImage: user.profileImage ?? "",
            isActive: user.isActive,
            companyId: user.companyId,
            roleId: found ? { _id: found._id, roleName: roleName(found) } : null,
          };
        }),
        meta,
      };
    },
  },
  "POST /role/add-sub-admin": {
    permissions: ["supervisor_list", "supervisor_add"],
    handler(ctx) {
      const { name, email, mobile, role } = staffProblems(ctx, ctx.body);
      db(ctx).companyShell.staff.push({
        _id: newId(),
        name,
        email,
        mobile,
        password: ctx.body.password,
        profileImage: "",
        userType: COMPANY_ROLE,
        roleId: role._id,
        companyId: companyOf(ctx.user),
        createdBy: ctx.user._id,
        isActive: 1,
        isDeleted: 0,
        google2faStatus: 2,
        google2faSecret: "",
        language: "en",
        notificationCount: 0,
        attendanceTimezone: "Asia/Kuwait",
        createdAt: nowIso(),
      });
      return { message: "role.sub_admin_created" };
    },
  },
  "PUT /role/update-sub-admin": {
    permissions: ["supervisor_list", "supervisor_update"],
    handler(ctx) {
      const user = findStaff(ctx, ctx.body.id);
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      const { name, email, mobile, role } = staffProblems(ctx, ctx.body, user._id);
      // Like the backend: a new role sends nothing to the person (inventory §2.5).
      Object.assign(user, { name, email, mobile, roleId: role._id });
      return { message: "role.sub_admin_updated" };
    },
  },
  "DELETE /role/delete-sub-admin": {
    permissions: ["supervisor_list", "supervisor_delete"],
    handler(ctx) {
      const user = findStaff(ctx, ctx.query.id);
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      user.isDeleted = 1;
      signOut(ctx, user._id);
      return { message: "role.sub_admin_deleted" };
    },
  },
  "PATCH /role/update-sub-admin-status": {
    permissions: ["supervisor_list", "supervisor_update"],
    handler(ctx) {
      const user = findStaff(ctx, ctx.query.id);
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      user.isActive = user.isActive === 1 ? 2 : 1;
      if (user.isActive === 2) signOut(ctx, user._id);
      return { message: user.isActive === 1 ? "role.role_activated" : "role.role_deactivated" };
    },
  },
  "GET /permission/list": {
    handler(ctx) {
      const grouped = {};
      for (const entry of catalogue(ctx).filter((row) => row.status === 1)) {
        const names = entry[ctx.lang] ?? entry.en;
        (grouped[names.moduleName] ??= []).push({ _id: entry._id, permissionName: entry.permissionName, showName: names.showName, moduleName: names.moduleName });
      }
      return { message: "permission.Permission_list", data: grouped };
    },
  },
};

/**
 * team.mjs's routes with company accounts added: the owner, and staff with the company keys.
 * Admin and sub admin requests go to team.mjs's handlers as before.
 */
export function withCompanyRoles(routes) {
  return routes.map((route) => {
    const company = companyTeam[`${route.method} ${route.path}`];
    if (!company) return route;
    return {
      ...route,
      auth: [...route.auth, ...COMPANY_SIDE],
      permissions: { ...(route.permissions ?? {}), ...(company.permissions ? { [COMPANY_ROLE]: company.permissions } : {}) },
      handler: (ctx) => (COMPANY_SIDE.includes(ctx.user.userType) ? company.handler(ctx) : route.handler(ctx)),
    };
  });
}

/* ---------------------------------------------- routes ---------------------------------------------- */

const baseGuardList = baseRoutes.find((route) => route.method === "GET" && route.path === "/gaurd/guard-list");
const baseGetSite = baseRoutes.find((route) => route.method === "GET" && route.path === "/site/get-site");

const routes = [
  /* Employees ---------------------------------------------------------------------------------- */
  {
    ...baseGuardList,
    handler(ctx) {
      db(ctx);
      // Site management sees the employees of its own site only.
      if (ctx.user.userType === SITE_MANAGEMENT) ctx.query.siteId = ctx.user._id;
      return baseGuardList.handler(ctx);
    },
  },
  {
    method: "POST",
    path: "/gaurd/add-guard",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_list", "employee_add"] },
    handler(ctx) {
      const data = db(ctx);
      const companyId = companyOf(ctx.user);
      const { policy } = personProblems(ctx, data, ctx.body, { kind: "employee", mode: "add" });
      const company = data.users.find((user) => user._id === companyId);
      const active = data.guards.filter((guard) => guard.companyId === companyId && guard.isDeleted === 0 && guard.isActive === 1).length;
      if (company?.guardLimit && active >= company.guardLimit) fail(400, ctx.t("guard.guard_limit_reached"));
      const { fields, inner, policyRef } = personFields(data, ctx.body, "employee", policy);
      const type = data.guardTypes.find((entry) => entry._id === ctx.body.guardType);
      const site = data.sites.find((entry) => entry._id === ctx.body.siteManagementId);
      const count = data.guards.filter((guard) => guard.companyId === companyId).length;
      data.guards.push({
        _id: newId(),
        ...fields,
        password: ctx.body.password,
        profileImage: fields.profileImage ?? "",
        userType: UserType.GUARD,
        companyId,
        isActive: 1,
        isDeleted: 0,
        google2faStatus: 2,
        language: "en",
        notificationCount: 0,
        attendanceTimezone: "Asia/Kuwait",
        createdAt: nowIso(),
        guard: {
          ...inner,
          guardNumber: text(ctx.body.guardNumber) || `ABS-${5001 + count}`,
          siteManagementId: site?._id ?? null,
          ...(typeof ctx.body.assetReturnEnabled === "boolean" ? { assetReturnEnabled: ctx.body.assetReturnEnabled } : {}),
        },
        guardType: { _id: type._id, title: type.title },
        siteDetails: site ? { _id: site._id, name: site.name, email: site.email } : null,
        leavePolicyDetails: policyRef,
        guardDocuments: documentsAfter([], ctx.body.guardDocument, []),
      });
      return { message: "guard.Guard_added" };
    },
  },
  {
    method: "PUT",
    path: "/gaurd/update-guard",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_list", "employee_update"] },
    handler(ctx) {
      const data = db(ctx);
      const guard = findGuard(ctx, data, ctx.body.guardId);
      // The leave policy changes only through /gaurd/:id/leave-policy/*; the old one is kept.
      const body = { ...ctx.body, leavePolicyId: guard.guard?.leavePolicyId ?? ctx.body.leavePolicyId };
      const { policy } = personProblems(ctx, data, body, { kind: "employee", mode: "edit", ownId: guard._id });
      const { fields, inner, policyRef } = personFields(data, body, "employee", policy);
      const type = data.guardTypes.find((entry) => entry._id === body.guardType);
      const site = data.sites.find((entry) => entry._id === body.siteManagementId);
      Object.assign(guard, fields, {
        guard: {
          ...guard.guard,
          ...inner,
          guardNumber: text(body.guardNumber) || guard.guard?.guardNumber,
          siteManagementId: site?._id ?? null,
          ...(typeof body.assetReturnEnabled === "boolean" ? { assetReturnEnabled: body.assetReturnEnabled } : {}),
        },
        guardType: { _id: type._id, title: type.title },
        siteDetails: site ? { _id: site._id, name: site.name, email: site.email } : null,
        leavePolicyDetails: policyRef,
        guardDocuments: documentsAfter(guard.guardDocuments, body.guardDocument, body.removeDocument),
      });
      return { message: "guard.Guard_updated" };
    },
  },
  {
    method: "PATCH",
    path: "/gaurd/guard-status",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_list", "employee_update"] },
    handler(ctx) {
      const guard = findGuard(ctx, db(ctx), ctx.query.guardId);
      guard.isActive = guard.isActive === 1 ? 2 : 1;
      if (guard.isActive === 2) signOut(ctx, guard._id);
      return { message: guard.isActive === 1 ? "guard.Guard_activated" : "guard.Guard_deactivated" };
    },
  },
  {
    method: "DELETE",
    path: "/gaurd/delete-guard",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_list", "employee_delete"] },
    handler(ctx) {
      const guard = findGuard(ctx, db(ctx), ctx.query.guardId);
      guard.isDeleted = 1;
      signOut(ctx, guard._id);
      return { message: "guard.Guard_deleted" };
    },
  },
  {
    method: "POST",
    path: "/gaurd/send-manual-notification",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["expire_document_notification"] },
    handler(ctx) {
      findGuard(ctx, db(ctx), ctx.body.guardId);
      return { message: "guard.notification_sent" };
    },
  },

  /* Employee types ----------------------------------------------------------------------------- */
  {
    method: "POST",
    path: "/gaurd/add-guard-type",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_type_list", "employee_type_add"] },
    handler(ctx) {
      const data = db(ctx);
      const title = text(ctx.body.title);
      if (title.length < 5 || title.length > 50 || !PERSON_NAME.test(title)) fail(422, { title: ctx.t("validation.invalid_value") });
      const companyId = companyOf(ctx.user);
      if (data.guardTypes.some((type) => type.companyId === companyId && type.isDeleted === 0 && type.title.toLowerCase() === title.toLowerCase())) {
        fail(422, { title: ctx.t("guardType.already_exists") });
      }
      data.guardTypes.push({ _id: newId(), title, companyId, isActive: 1, isDeleted: 0, createdAt: nowIso() });
      return { message: "guardType.added" };
    },
  },
  {
    method: "PUT",
    path: "/gaurd/update-guard-type",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_type_list", "employee_type_update"] },
    handler(ctx) {
      const data = db(ctx);
      const type = data.guardTypes.find((entry) => entry._id === ctx.body._id && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!type) fail(404, ctx.t("guardType.not_found"));
      const title = text(ctx.body.title);
      // The update validator has no character rule (inventory §4.2).
      if (title.length < 5 || title.length > 50) fail(422, { title: ctx.t("validation.invalid_value") });
      type.title = title;
      for (const guard of data.guards) if (guard.guardType?._id === type._id) guard.guardType = { _id: type._id, title };
      return { message: "guardType.updated" };
    },
  },
  {
    method: "PATCH",
    path: "/gaurd/active-guard-types",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_type_list", "employee_type_update"] },
    handler(ctx) {
      const type = db(ctx).guardTypes.find((entry) => entry._id === ctx.query.guardTypeId && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!type) fail(404, ctx.t("guardType.not_found"));
      type.isActive = type.isActive === 1 ? 2 : 1;
      return { message: type.isActive === 1 ? "guardType.activated" : "guardType.deactivated" };
    },
  },
  {
    method: "DELETE",
    path: "/gaurd/delete-guard-type",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["employee_type_list", "employee_type_delete"] },
    handler(ctx) {
      const type = db(ctx).guardTypes.find((entry) => entry._id === ctx.body._id && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!type) fail(404, ctx.t("guardType.not_found"));
      type.isDeleted = 1;
      return { message: "guardType.deleted" };
    },
  },
  { prefix: "/gaurd/0", handler: leaveHandler },
  ...["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => ({ prefix: `/gaurd/${digit}`, handler: leaveHandler })),

  /* Site supervisors --------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/site-supervisor/list",
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list"] },
    handler(ctx) {
      const data = db(ctx);
      let rows = supervisorsOf(data).filter((person) => person.companyId === companyOf(ctx.user) && person.isDeleted === 0);
      if (ctx.user.userType === SITE_MANAGEMENT) rows = rows.filter((person) => (person.supervisor?.siteManagementIds ?? []).includes(ctx.user._id));
      const regex = search(ctx.query);
      if (regex) rows = rows.filter((person) => [person.name, person.email, person.mobile, person.supervisor?.supervisorNumber].some((value) => regex.test(String(value ?? ""))));
      if (ctx.query.isActive === "1" || ctx.query.isActive === "2") rows = rows.filter((person) => person.isActive === Number(ctx.query.isActive));
      if (OBJECT_ID.test(String(ctx.query.siteId ?? ""))) rows = rows.filter((person) => (person.supervisor?.siteManagementIds ?? []).includes(ctx.query.siteId));
      const { data: shown, meta } = page(ctx.query, rows);
      return {
        data: shown.map((person) => ({
          _id: person._id,
          name: person.name,
          email: person.email,
          mobile: person.mobile,
          profileImage: person.profileImage ?? "",
          isActive: person.isActive,
          supervisorNumber: person.supervisor?.supervisorNumber ?? "",
          sites: supervisorSites(data, person).map(({ _id, name }) => ({ _id, name })),
          createdAt: person.createdAt,
        })),
        meta,
      };
    },
  },
  {
    method: "GET",
    path: "/site-supervisor/get",
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_view"] },
    handler(ctx) {
      const data = db(ctx);
      const person = findSupervisor(ctx, data, ctx.query.siteSupervisorId);
      return { data: { ...omit(person, ["password", "companyId", "userType", "isDeleted", "google2faSecret"]), sites: supervisorSites(data, person) } };
    },
  },
  {
    method: "POST",
    path: "/site-supervisor/add",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_add"] },
    handler(ctx) {
      const data = db(ctx);
      const { policy } = personProblems(ctx, data, ctx.body, { kind: "supervisor", mode: "add" });
      const { fields, inner, policyRef } = personFields(data, ctx.body, "supervisor", policy);
      const count = supervisorsOf(data).length;
      data.companyShell.siteSupervisors.push({
        _id: newId(),
        ...fields,
        password: ctx.body.password,
        profileImage: fields.profileImage ?? "",
        userType: UserType.SITE_SUPERVISOR,
        companyId: companyOf(ctx.user),
        isActive: 1,
        isDeleted: 0,
        google2faStatus: 2,
        language: "en",
        notificationCount: 0,
        attendanceTimezone: "Asia/Kuwait",
        createdAt: nowIso(),
        supervisor: { ...inner, supervisorNumber: text(ctx.body.supervisorNumber) || `SUP-${501 + count}`, siteManagementIds: ctx.body.siteManagementIds },
        leavePolicy: policyRef,
        documents: documentsAfter([], ctx.body.siteSupervisorDocument, []),
      });
      return { message: "siteSupervisor.added" };
    },
  },
  {
    method: "PUT",
    path: "/site-supervisor/update",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_update"] },
    handler(ctx) {
      const data = db(ctx);
      const person = findSupervisor(ctx, data, ctx.body.siteSupervisorId);
      const { policy } = personProblems(ctx, data, ctx.body, { kind: "supervisor", mode: "edit", ownId: person._id });
      const { fields, inner, policyRef } = personFields(data, ctx.body, "supervisor", policy);
      Object.assign(person, fields, {
        supervisor: {
          ...(person.supervisor ?? {}),
          ...inner,
          supervisorNumber: text(ctx.body.supervisorNumber) || person.supervisor?.supervisorNumber || "",
          siteManagementIds: ctx.body.siteManagementIds,
        },
        leavePolicy: policyRef,
        documents: documentsAfter(person.documents, ctx.body.siteSupervisorDocument, ctx.body.removeDocument),
      });
      return { message: "siteSupervisor.updated" };
    },
  },
  {
    method: "PATCH",
    path: "/site-supervisor/status",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_update"] },
    handler(ctx) {
      const person = findSupervisor(ctx, db(ctx), ctx.query.siteSupervisorId);
      person.isActive = person.isActive === 1 ? 2 : 1;
      if (person.isActive === 2) signOut(ctx, person._id);
      return { message: person.isActive === 1 ? "siteSupervisor.activated" : "siteSupervisor.deactivated" };
    },
  },
  {
    method: "DELETE",
    path: "/site-supervisor/delete",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_delete"] },
    handler(ctx) {
      const person = findSupervisor(ctx, db(ctx), ctx.query.siteSupervisorId);
      person.isDeleted = 1;
      signOut(ctx, person._id);
      return { message: "siteSupervisor.deleted" };
    },
  },

  /* Sites -------------------------------------------------------------------------------------- */
  {
    ...baseGetSite,
    auth: [...baseGetSite.auth],
    handler(ctx) {
      db(ctx);
      // Site management reads its own site only.
      if (ctx.user.userType === SITE_MANAGEMENT && ctx.query.siteId !== ctx.user._id) fail(404, ctx.t("site.Site_not_found"));
      return { data: omit(baseGetSite.handler(ctx).data, ["password", "google2faSecret"]) };
    },
  },
  {
    method: "POST",
    path: "/site/add-site",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_list", "site_add"] },
    handler(ctx) {
      const data = db(ctx);
      const companyId = companyOf(ctx.user);
      const fields = siteFields(ctx, data, ctx.body, { mode: "add" });
      const company = data.users.find((user) => user._id === companyId);
      const active = data.sites.filter((site) => site.companyId === companyId && site.isDeleted === 0 && site.isActive === 1).length;
      if (company?.siteLimit && active >= company.siteLimit) fail(400, ctx.t("site.site_limit_reached"));
      data.sites.push({
        _id: newId(),
        ...fields,
        password: ctx.body.password,
        profileImage: "",
        userType: SITE_MANAGEMENT,
        companyId,
        isActive: 1,
        isDeleted: 0,
        google2faStatus: 2,
        language: "en",
        notificationCount: 0,
        attendanceTimezone: "Asia/Kuwait",
        selfieReminderCount: null,
        selfieActionTimeoutMinutes: null,
        qrKey: `practice-qr-${randomBytes(6).toString("hex")}`,
        qrGeneratedAt: nowIso(),
        createdAt: nowIso(),
      });
      return { message: "site.Site_added" };
    },
  },
  {
    method: "PUT",
    path: "/site/update-site",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_list", "site_update"] },
    handler(ctx) {
      const data = db(ctx);
      const site = data.sites.find((entry) => entry._id === ctx.body.siteId && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!site) fail(404, ctx.t("site.Site_not_found"));
      const fields = siteFields(ctx, data, ctx.body, { mode: "edit", ownId: site._id });
      // A new email or mobile number signs the site out.
      if (fields.email !== site.email || fields.mobile !== site.mobile) signOut(ctx, site._id);
      Object.assign(site, fields);
      for (const guard of data.guards) if (guard.siteDetails?._id === site._id) guard.siteDetails = { _id: site._id, name: site.name, email: site.email };
      return { message: "site.Site_updated" };
    },
  },
  {
    method: "PATCH",
    path: "/site/site-status",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_list", "site_update"] },
    handler(ctx) {
      const site = db(ctx).sites.find((entry) => entry._id === ctx.query.siteId && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!site) fail(404, ctx.t("site.Site_not_found"));
      site.isActive = site.isActive === 1 ? 2 : 1;
      if (site.isActive === 2) signOut(ctx, site._id);
      return { message: site.isActive === 1 ? "site.Site_activated" : "site.Site_deactivated" };
    },
  },
  {
    method: "DELETE",
    path: "/site/delete-site",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_list", "site_delete"] },
    handler(ctx) {
      const site = db(ctx).sites.find((entry) => entry._id === ctx.query.siteId && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!site) fail(404, ctx.t("site.Site_not_found"));
      site.isDeleted = 1;
      signOut(ctx, site._id);
      return { message: "site.Site_deleted" };
    },
  },
  {
    method: "POST",
    path: "/site/regenerate-qr",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["site_list", "site_qr"] },
    handler(ctx) {
      const site = db(ctx).sites.find((entry) => entry._id === ctx.body.siteId && entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0);
      if (!site) fail(404, ctx.t("site.Site_not_found"));
      return newQr(site);
    },
  },
  {
    method: "POST",
    path: "/site/my-qr",
    auth: [SITE_MANAGEMENT],
    handler(ctx) {
      return newQr(ctx.user);
    },
  },

  /* Choices for the forms ---------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/company-leave-policy/company-get-leave-policies",
    auth: COMPANY_SIDE,
    permissions: { [COMPANY_ROLE]: ["leave_policy_list"] },
    handler(ctx) {
      let rows = db(ctx).companyPeople.leavePolicies.filter((entry) => entry.companyId === companyOf(ctx.user) && entry.isDeleted === 0 && entry.isActive === 1);
      if (ctx.query.usableFor) rows = rows.filter((entry) => entry.usableFor === Number(ctx.query.usableFor));
      const { data, meta } = paging(ctx.query, rows);
      return { data: data.map(({ _id, policyName, usableFor }) => ({ _id, policyName, usableFor })), meta };
    },
  },
  {
    method: "GET",
    path: "/countries/list-countries",
    auth: [...COMPANY_SIDE, UserType.ADMIN, UserType.SUB_ADMIN],
    handler(ctx) {
      return {
        data: db(ctx).companyPeople.countries.map((entry) => ({
          _id: entry._id,
          name: ctx.lang === "ar" ? entry.ar.name : entry.name,
          nationality: ctx.lang === "ar" ? entry.ar.nationality : entry.nationality,
        })),
      };
    },
  },
  {
    method: "GET",
    path: "/countries/list-states",
    auth: [...COMPANY_SIDE, UserType.ADMIN, UserType.SUB_ADMIN],
    handler(ctx) {
      return { data: db(ctx).companyPeople.states.filter((entry) => entry.countryId === ctx.query.country_id).map(({ _id, name }) => ({ _id, name })) };
    },
  },
  {
    method: "GET",
    path: "/countries/list-cities",
    auth: [...COMPANY_SIDE, UserType.ADMIN, UserType.SUB_ADMIN],
    handler(ctx) {
      return { data: db(ctx).companyPeople.cities.filter((entry) => entry.stateId === ctx.query.state_id).map(({ _id, name }) => ({ _id, name })) };
    },
  },
];

function newQr(site) {
  site.qrKey = `practice-qr-${randomBytes(6).toString("hex")}`;
  site.qrGeneratedAt = nowIso();
  return { message: "site.qr_regenerated", data: { qrKey: site.qrKey, generatedAt: site.qrGeneratedAt } };
}

/** siteValidator: the fields the form sends, with the radius in kilometres. */
function siteFields(ctx, data, body, { mode, ownId }) {
  const problems = {};
  const name = text(body.name);
  if (!name) problems.name = ctx.t("validation.field_required");
  else if (name.length < 2 || name.length > 50 || !SITE_NAME.test(name)) problems.name = ctx.t("validation.invalid_value");
  const email = text(body.email);
  if (!email) problems.email = ctx.t("validation.field_required");
  else if (!EMAIL.test(email)) problems.email = ctx.t("validation.invalid_value");
  const mobile = text(body.mobile);
  if (!mobile) problems.mobile = ctx.t("validation.field_required");
  else if (mobile.length < 8 || mobile.length > 20) problems.mobile = ctx.t("validation.invalid_value");
  contactProblems(ctx, data, { email, mobile }, ownId, problems);
  if (mode === "add" && !PASSWORD.test(String(body.password ?? ""))) problems.password = ctx.t("validation.password_complexity");
  if (!text(body.address)) problems.address = ctx.t("validation.field_required");
  if (!placeIds(data, body)) problems.countryId = ctx.t("validation.field_required");
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) problems.latitude = ctx.t("validation.invalid_value");
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) problems.longitude = ctx.t("validation.invalid_value");
  const radius = Number(body.allowedRadius);
  if (!Number.isFinite(radius) || radius < 0.001 || radius > 100) problems.allowedRadius = ctx.t("validation.invalid_value");
  fieldErrors(problems);
  return {
    name,
    email,
    mobile,
    address: { fullAddress: text(body.address), country: body.country ?? "", state: body.state ?? "", city: body.city ?? "" },
    countryId: body.countryId,
    stateId: body.stateId ?? null,
    cityId: body.cityId ?? null,
    location: { type: "Point", coordinates: [longitude, latitude] },
    allowedRadius: radius,
  };
}

export default routes;
