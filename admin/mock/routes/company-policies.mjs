/**
 * Policies in the Company and Site panels on the practice server (batch C8b), like backend
 * policyController for a company owner (3), company staff (4) and site management (6):
 * - GET /policies/get-policies: `type=created` (the company's own; staff need `policy_List`, and a
 *   refusal comes back as a 500, as the backend's catch does) and `type=assigned` (the Admin's and
 *   the company's showing policies meant for this person);
 * - POST /policies/add-update-policy (staff: `add_policy` or `edit_policy`), with the backend's
 *   English refusals when a template was already used for the same people;
 * - DELETE /policies/delete-policy (`delete_policy`) and PATCH /policies/policy-status
 *   (`policy_status` or `status_policy`);
 * - GET /policy-templates/get-policies for company accounts (JwtAuth 1, 2, 3, 4, 5, 8).
 *
 * The Admin practice routes (content.mjs) keep their handlers for Admin accounts: their routes are
 * widened here to the company types. Company policies live in `db.companyPolicies`.
 */
import { companyOf, hasKeys } from "../lib/company-chat.mjs";
import { fail, findPerson, UserType } from "../lib/helpers.mjs";

import { pattern } from "./companies.mjs";
import contentRoutes, { validatePost } from "./content.mjs";

const { COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const READERS = [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const LANGS = ["en", "ar", "hi", "ur"];
const M = {
  // The backend answers with these keys (no translation); the portal shows its own words.
  created: "policy.Policy_created",
  updated: "policy.Policy_updated",
  deleted: "policy.Policy_deleted",
  activated: "policy.Policy_activated",
  deactivated: "policy.Policy_deactivated",
  notFound: "policy.Policy_not_found",
  invalid: "policy.Policy_id_required",
  listed: "policy.Policy_list",
};

let counter = 0;
const newId = () => {
  counter += 1;
  return `67c8bf${Date.now().toString(16).slice(-8).padStart(8, "0")}${counter.toString(16).padStart(10, "0")}`;
};
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id));

function table(db) {
  db.companyPolicies ??= {};
  db.companyPolicies.policies ??= [];
  return db.companyPolicies.policies;
}

/* Patching the Admin routes ------------------------------------------------------------------- */

function take(method, path) {
  const route = contentRoutes.find((entry) => entry.method === method && entry.path === path);
  if (!route) throw new Error(`company-policies: no route ${method} ${path} to widen`);
  return route;
}

/** Company accounts of `types` get `handler`; everyone else keeps the route's own handler. */
function widen(method, path, handler, types) {
  const route = take(method, path);
  const original = route.handler;
  if (route.auth.length > 0) route.auth = [...new Set([...route.auth, ...types])];
  route.handler = (ctx) => (types.includes(ctx.user?.userType) ? handler(ctx) : original(ctx));
}

/** checkUserPermissionMiddleware: 406 when the staff role lacks every one of `names`. */
function needsAny(ctx, ...names) {
  if (ctx.user.userType === COMPANY_ROLE && !names.some((name) => hasKeys(ctx.db, ctx.user, name))) fail(406, ctx.t("permission.module_access_denied"));
}

/* Rows ---------------------------------------------------------------------------------------- */

const templateNames = (db) => Object.fromEntries((db.roleTemplates ?? []).map((role) => [role.roleCode, role.defaultName]));

function policyRow(db, row) {
  const names = templateNames(db);
  const creator = row.createdBy ? findPerson(db, row.createdBy) : null;
  const template = row.policyTemplate ? (db.policyTemplates ?? []).find((entry) => entry._id === row.policyTemplate) : null;
  return {
    _id: row._id,
    title: row.title,
    description: row.description,
    targetType: row.targetType,
    targetOwner: row.targetOwner,
    // getPolicyList swaps template codes for the template's name.
    roleCodes: [5, 6, 8].includes(row.targetType) ? [] : (row.roleCodes ?? []).map((code) => names[code] ?? code),
    roleIds: row.roleIds ?? [],
    status: row.status,
    createdBy: creator ? { _id: creator._id, name: creator.name, email: creator.email ?? "", userType: creator.userType } : null,
    createdByType: row.createdByType ?? 1,
    companyId: row.companyId ?? null,
    policyTemplate: template ? { _id: template._id, title: template.title } : null,
    document: row.document ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The staff member's role, its template code and the template's id (the backend's role match). */
function roleOf(db, user) {
  const role = db.roles.find((entry) => entry._id === user.roleId) ?? null;
  const code = role?.roleCode ?? "";
  const templateId = code ? ((db.roleTemplates ?? []).find((entry) => entry.roleCode === code)?._id ?? null) : null;
  return { ids: [user.roleId, templateId].filter(Boolean), code: code.toLowerCase() };
}

/** getPolicyList `type=assigned`: showing policies of the Admin or the company, meant for this person. */
function assignedTo(db, user, row) {
  if (row.status !== 1 || row.isDeleted !== 0) return false;
  if (row.companyId && row.companyId !== companyOf(user)) return false;
  if (user.userType === COMPANY) return row.targetType === COMPANY && row.targetOwner === true;
  if ([GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR].includes(user.userType)) return row.targetType === user.userType;
  const role = roleOf(db, user);
  return (
    row.targetType === COMPANY &&
    ((row.roleCodes ?? []).some((code) => code.toLowerCase() === "all" || (role.code && code.toLowerCase() === role.code)) ||
      (row.roleIds ?? []).some((id) => role.ids.includes(id)))
  );
}

/** resolveRoleIdsFromRoleCodes for a company: its roles by template code or name. */
function roleIdsOf(db, company, codes) {
  if (codes.length === 1 && codes[0].toLowerCase() === "all") return [];
  return db.roles.filter((role) => role.companyId === company && (codes.includes(role.roleCode) || codes.includes(role.name))).map((role) => role._id);
}

/** The duplicate-template check of addOrUpdatePolicy (create only), with its English sentences. */
function checkTemplate(ctx, templateId, targetType, roleCodes) {
  const { db, user } = ctx;
  // The backend narrows to the company only for the owner (staff are checked against every company).
  const all = [...(db.policies ?? []), ...table(db)];
  const existing = all.filter((row) => row.isDeleted === 0 && row.policyTemplate === templateId && row.targetType === targetType && (user.userType !== COMPANY || row.companyId === companyOf(user)));
  if (existing.length === 0) return;
  if (targetType !== COMPANY) fail(400, "This policy is already assigned.");
  const assigned = [...new Set(existing.flatMap((row) => row.roleCodes ?? []))];
  if (assigned.some((code) => code.toLowerCase() === "all")) fail(400, "This policy is already assigned to ALL roles.");
  if (roleCodes.some((code) => code.toLowerCase() === "all") && assigned.length > 0) {
    fail(400, "This policy is already assigned to specific roles. Please remove them before assigning to ALL roles.");
  }
  const twice = roleCodes.filter((code) => assigned.includes(code));
  if (twice.length > 0) fail(400, `This policy is already assigned to role(s): ${twice.join(", ")}`);
}

/* Routes -------------------------------------------------------------------------------------- */

const mine = (ctx) => table(ctx.db).filter((row) => row.companyId === companyOf(ctx.user) && row.isDeleted === 0);

function find(ctx) {
  const id = String(ctx.query.policyId ?? "");
  if (!OBJECT_ID.test(id)) fail(400, ctx.t(M.invalid));
  const row = mine(ctx).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t(M.notFound));
  return row;
}

widen(
  "GET",
  "/policies/get-policies",
  (ctx) => {
    const { db, user, query } = ctx;
    const type = String(query.type ?? "created");
    let rows;
    if (type === "assigned") rows = [...(db.policies ?? []), ...table(db)].filter((row) => assignedTo(db, user, row));
    else {
      // checkUserPermission throws inside the try: the backend answers 500 with its message.
      if (user.userType === COMPANY_ROLE && !hasKeys(db, user, "policy_List")) fail(500, ctx.t("permission.module_access_denied"));
      rows = mine(ctx);
    }
    const search = String(query.search ?? "").trim();
    const regex = search ? pattern(search) : null;
    const status = String(query.status ?? "all").trim() || "all";
    const visibleTo = query.visibleTo ? Number(query.visibleTo) : undefined;
    rows = rows
      .filter((row) => !regex || regex.test(row.title?.en ?? "") || regex.test(row.description?.en ?? ""))
      .filter((row) => status === "all" || String(row.status) === status)
      .filter((row) => visibleTo === undefined || row.targetType === visibleTo)
      .sort(newest);
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const totalPages = Math.ceil(rows.length / limit);
    return {
      message: M.listed,
      data: rows.slice((page - 1) * limit, page * limit).map((row) => policyRow(db, row)),
      meta: { total: rows.length, page, limit, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 },
    };
  },
  READERS,
);

widen(
  "POST",
  "/policies/add-update-policy",
  (ctx) => {
    const { db, body, user } = ctx;
    needsAny(ctx, "add_policy", "edit_policy");
    const company = companyOf(user);
    const targetType = Number(body.targetType);
    const roleCodes = targetType === COMPANY && Array.isArray(body.roleCodes) ? body.roleCodes.filter((code) => typeof code === "string" && code.trim()) : [];
    // policyValidator for a company sender: staff policies need roles.
    if (targetType === COMPANY && roleCodes.length === 0) fail(422, { roleCodes: ctx.t("validation.role_ids_required") });
    ctx.body = { ...body, targetOwner: false, roleCodes };
    validatePost(ctx);
    const title = body.title ?? {};
    const description = body.description ?? {};
    for (const lang of LANGS) {
      if (!String(title[lang] ?? "").trim()) fail(400, `policy.Title_${lang}_required`);
      if (!String(description[lang] ?? "").trim()) fail(400, `policy.Description_${lang}_required`);
    }
    const texts = {
      title: Object.fromEntries(LANGS.map((lang) => [lang, String(title[lang]).trim()])),
      description: Object.fromEntries(LANGS.map((lang) => [lang, String(description[lang]).trim()])),
    };
    const now = new Date().toISOString();
    if (body._id) {
      ctx.query = { policyId: String(body._id) };
      const row = find(ctx);
      Object.assign(row, texts, { targetType, updatedAt: now });
      row.roleCodes = targetType === COMPANY ? roleCodes : [];
      row.roleIds = targetType === COMPANY ? roleIdsOf(db, company, roleCodes) : [];
      return { message: M.updated };
    }
    const templateId = typeof body.policyTemplate === "string" && OBJECT_ID.test(body.policyTemplate) ? body.policyTemplate : null;
    if (templateId) checkTemplate(ctx, templateId, targetType, roleCodes);
    table(db).push({
      _id: newId(),
      companyId: company,
      ...texts,
      targetType,
      targetOwner: false,
      roleCodes,
      roleIds: roleIdsOf(db, company, roleCodes),
      status: 1,
      policyTemplate: templateId,
      createdBy: user._id,
      createdByType: user.userType,
      document: [],
      isDeleted: 0,
      createdAt: now,
      updatedAt: now,
    });
    return { message: M.created };
  },
  COMPANY_SIDE,
);

widen(
  "DELETE",
  "/policies/delete-policy",
  (ctx) => {
    needsAny(ctx, "delete_policy");
    const row = find(ctx);
    row.isDeleted = 1;
    return { message: M.deleted };
  },
  COMPANY_SIDE,
);

widen(
  "PATCH",
  "/policies/policy-status",
  (ctx) => {
    needsAny(ctx, "policy_status", "status_policy");
    const row = find(ctx);
    row.status = row.status === 1 ? 2 : 1;
    row.updatedAt = new Date().toISOString();
    return { message: row.status === 1 ? M.activated : M.deactivated };
  },
  COMPANY_SIDE,
);

// Policy templates (GET /policy-templates/get-policies: JwtAuth 1, 2, 3, 4, 5, 8), the same list.
const templates = take("GET", "/policy-templates/get-policies");
templates.auth = [...new Set([...templates.auth, COMPANY, COMPANY_ROLE])];

/** Every path here is an Admin route widened above. */
const routes = [];

export default routes;
