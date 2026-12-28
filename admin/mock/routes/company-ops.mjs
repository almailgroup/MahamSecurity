/**
 * Operations at a company on the practice server (batch C5): incident reports, visitors, tasks,
 * complaints, notes, deliveries and assets. Auth types and role permissions follow
 * backend/src/routes/{incidentReport,visitor,task,complain,note,delivery,asset}/...; where the
 * backend checks no permission (incident export, task approve/status/export/schedules, notes),
 * neither does this server.
 *
 * Paths with an id inside (`/assets/:id`, `/visitor/visitor-details/:id`) and the file exports are
 * served by a small dispatcher (`dynamic`) that signs in and opens the request like the main router.
 * GET /common/roles-list, /common/role-users and the three note paths are also used by the Admin
 * panel (mock/routes/comms.mjs): Admin accounts are handed to those handlers unchanged.
 */
import { randomBytes } from "node:crypto";

import seedData from "../data/company-ops.mjs";
import { open, seal } from "../lib/envelope.mjs";
import { allPeople, fail, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import commsRoutes from "./comms.mjs";
import { companyDb, paging, pattern } from "./companies.mjs";

const { ADMIN, SUB_ADMIN, COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const ADMINS = [ADMIN, SUB_ADMIN];
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const EVERYONE = [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const HOUR = 3_600_000;
const ZONE_OFFSET = 3 * HOUR;

const role = (...names) => ({ [COMPANY_ROLE]: names });
const newId = () => randomBytes(12).toString("hex");
const nowIso = () => new Date().toISOString();

/* Helpers -------------------------------------------------------------------------------------- */

const ops = (db) => {
  companyDb(db);
  db.companyOps ??= { incidentTypes: [], incidents: [], visitors: [], tasks: [], taskDays: [], complaints: [], notes: [], deliveryTypes: [], deliveries: [], assetCategories: [], assets: [] };
  return db.companyOps;
};

const companyOf = (user) => (user.userType === COMPANY ? user._id : user.companyId);
const isOwner = (user) => user.userType === COMPANY;
/** The site a site management account, employee or supervisor belongs to. */
const siteOf = (db, user) => {
  if (user.userType === SITE_MANAGEMENT) return user._id;
  const person = allPeople(db).find((entry) => entry._id === user._id);
  return person?.siteManagementId ?? person?.siteDetails?._id ?? person?.supervisor?.siteManagementIds?.[0] ?? null;
};

/** `{ _id, name }` of anyone, or null. */
function ref(db, id, extra = {}) {
  if (!id) return null;
  const person = allPeople(db).find((entry) => entry._id === id);
  if (person) return { _id: person._id, name: person.name, userType: person.userType, isActive: person.isActive, ...extra };
  const found = db.roles.find((entry) => entry._id === id);
  return found ? { _id: found._id, name: found.name } : { _id: id, name: "" };
}

const roleName = (db, id) => db.roles.find((entry) => entry._id === id)?.name ?? "";

/** The company day (YYYY-MM-DD) of an instant, and the range filter on it. */
const ymd = (value) => (value ? new Date(Date.parse(value) + ZONE_OFFSET).toISOString().slice(0, 10) : "");
const inDays = (value, from, to) => {
  const day = ymd(value);
  return (!from || day >= from) && (!to || day <= to);
};
const newest = (key) => (a, b) => String(b[key] ?? "").localeCompare(String(a[key] ?? "")) || String(b._id).localeCompare(String(a._id));
const matches = (search, ...texts) => {
  if (!search) return true;
  const regex = pattern(search);
  return texts.some((text) => regex.test(String(text ?? "")));
};
/** For servers that escape the search themselves (deliveries, assets). */
const contains = (search, ...texts) => !search || texts.some((text) => String(text ?? "").toLowerCase().includes(String(search).toLowerCase()));

const docs = (list) =>
  (Array.isArray(list) ? list : [])
    .map((file) => ({
      _id: newId(),
      name: String(file?.name ?? "file"),
      fileUrl: String(file?.fileUrl ?? file?.path ?? ""),
      fileType: String(file?.fileType ?? file?.type ?? ""),
      type: String(file?.type ?? file?.fileType ?? ""),
      fileSize: Number(file?.fileSize ?? file?.size) || 0,
      size: String(file?.size ?? file?.fileSize ?? ""),
    }))
    .filter((file) => file.fileUrl);

/** An export answer: a CSV body (a PDF request gets the same rows; the practice server has no PDF writer). */
const exportFile = (ctx, name, header, rows) => {
  const format = Number(ctx.query.exportType);
  if (![1, 2].includes(format)) fail(422, { exportType: "Export type is required." });
  const lines = [header, ...rows.map((row) => row.map((cell) => JSON.stringify(String(cell ?? ""))).join(","))];
  return { file: { name: `${name}.${format === 2 ? "pdf" : "csv"}`, format, body: Buffer.from(lines.join("\n"), "utf8") } };
};

/* Signed-in requests for the dispatcher (like company-time.mjs) -------------------------------- */

function translate(lang) {
  const table = { ...seedData.messages.en, ...(lang === "ar" ? seedData.messages.ar : {}) };
  return (key, values = {}) => String(table[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name] ?? ""));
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
    const found = state.db.roles.find((entry) => entry._id === user.roleId);
    if (!found) throw new HttpError(401, "Role not found.");
    const has = (name) => found.permissions.includes(name);
    if (!(route.anyPermission ? needed.some(has) : needed.every(has))) throw new HttpError(406, "You do not have permission to access this module.");
  }
  return user;
}

function dynamic(table) {
  return async (raw) => {
    const { req, res, url, method, state, env, readRaw, sendJson } = raw;
    const plain = req.headers.env === "test";
    try {
      for (const route of table) {
        if (route.method !== method) continue;
        const match = route.pattern.exec(url.pathname);
        if (!match) continue;
        const query = Object.fromEntries(url.searchParams);
        const user = signedIn(raw, route, query);
        let body = {};
        if (method !== "GET") {
          const text = (await readRaw(req)).toString("utf8");
          if (text.trim()) {
            try {
              body = JSON.parse(text);
            } catch {
              throw new HttpError(400, "Invalid JSON");
            }
            if (!plain && body && typeof body === "object" && Object.keys(body).length > 0) {
              if (typeof body.value !== "string") throw new HttpError(400, "ENCRYPT_DATA_IS_REQUIRED");
              body = open(body, env.MAHAM_REQUEST_KEY, env.MAHAM_REQUEST_IV);
            }
          }
        }
        const lang = req.headers.lang === "ar" ? "ar" : "en";
        const ctx = { query, body: body ?? {}, user, lang, t: translate(lang), state, params: match.groups ?? {}, get db() { return state.db; } };
        const result = await route.handler(ctx);
        if (result?.file) {
          res.writeHead(200, {
            "Content-Type": result.file.format === 2 ? "application/pdf" : "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${result.file.name}"`,
            "Content-Length": result.file.body.length,
          });
          res.end(result.file.body);
          return;
        }
        const payload = {};
        if (result?.message) payload.message = ctx.t(result.message, result.values);
        if (result?.data !== undefined && result?.data !== null) payload.data = result.data;
        if (result?.meta !== undefined) payload.meta = result.meta;
        sendJson(res, 200, plain ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
        return;
      }
      sendJson(res, 404, { error: `Route ${method} ${url.pathname} not found` });
    } catch (error) {
      if (error instanceof HttpError) sendJson(res, error.status, { error: error.error });
      else {
        console.error("[mock]", error);
        sendJson(res, 500, { error: "Internal server error" });
      }
    }
  };
}

const ID = "(?<id>[a-f0-9]{24})";

/** Admin accounts keep the Admin practice handlers of mock/routes/comms.mjs. */
function withAdmin(method, path, handler) {
  const admin = commsRoutes.find((route) => route.method === method && route.path === path);
  return (ctx) => {
    if (ADMINS.includes(ctx.user.userType)) {
      if (!admin || !admin.auth.includes(ctx.user.userType)) fail(406, `Access denied. Required roles: [${(admin?.auth ?? []).join(", ")}]`);
      return admin.handler(ctx);
    }
    return handler(ctx);
  };
}

/** The role permissions a route asks of company staff, checked inside a handler shared with Admin. */
function needs(ctx, ...names) {
  if (ctx.user.userType !== COMPANY_ROLE || ctx.query.isPermission === "true") return;
  const found = ctx.db.roles.find((entry) => entry._id === ctx.user.roleId);
  if (!found || !names.every((name) => found.permissions.includes(name))) fail(406, ctx.t("ops.permission_denied"));
}

/* Incident reports ----------------------------------------------------------------------------- */

function incidentRow(db, row) {
  const data = ops(db);
  const kind = data.incidentTypes.find((entry) => entry._id === row.incidentTypeId);
  return {
    ...row,
    incidentTypeId: kind ? { _id: kind._id, title: kind.title } : row.incidentTypeId,
    siteManagementId: ref(db, row.siteManagementId),
    guardId: ref(db, row.guardId),
    siteSupervisorId: ref(db, row.siteSupervisorId),
    createdById: row.createdById,
    assignedToRoleData: row.assignedToRoleId ? { _id: row.assignedToRoleId, roleName: roleName(db, row.assignedToRoleId) } : null,
    assignedToUsers: (row.assignedTo ?? []).map((id) => ref(db, id)).filter(Boolean),
  };
}

function incidentsFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).incidents.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.siteManagementId === user._id || (row.assignType === 6 && row.assignedTo.includes(user._id)));
  if (user.userType === COMPANY_ROLE) {
    // Staff see unassigned reports and those given to their role or to them.
    rows = rows.filter((row) => row.assignType !== 4 || row.assignedToRoleId === user.roleId || row.assignedTo.includes(user._id));
  }
  if (query.reportType) rows = rows.filter((row) => row.createdByType === Number(query.reportType));
  if (query.status) rows = rows.filter((row) => row.status === query.status);
  if (OBJECT_ID.test(query.siteId ?? "")) rows = rows.filter((row) => row.siteManagementId === query.siteId);
  if (OBJECT_ID.test(query.guardId ?? "")) rows = rows.filter((row) => row.guardId === query.guardId);
  if (OBJECT_ID.test(query.siteSupervisorId ?? "")) rows = rows.filter((row) => row.siteSupervisorId === query.siteSupervisorId);
  if (query.fromDate || query.toDate) rows = rows.filter((row) => inDays(row.createdAt, query.fromDate, query.toDate));
  rows = rows.filter((row) => matches(query.search, row.subject, row.description));
  return rows.sort(newest("createdAt"));
}

function findIncident(ctx, id) {
  const row = incidentsFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

const untouched = (row) => row.status === "pending" && row.companyResponse.length === 0 && !row.assignType;

function checkIncidentForm(ctx) {
  const { body } = ctx;
  const problems = {};
  const kind = ops(ctx.db).incidentTypes.find((entry) => entry._id === body.incidentTypeId && entry.companyId === companyOf(ctx.user));
  if (!kind) problems.incidentTypeId = "Choose a valid incident type.";
  const subject = String(body.subject ?? "").trim();
  if (subject.length < 2 || subject.length > 200) problems.subject = "Subject must be 2 to 200 characters.";
  const description = String(body.description ?? "").trim();
  if (description.length < 5 || description.length > 2000) problems.description = "Description must be 5 to 2000 characters.";
  if (!body.incidentDate || Number.isNaN(Date.parse(body.incidentDate))) problems.incidentDate = "Incident date is required.";
  else if (Date.parse(body.incidentDate) > Date.now() + 60_000) problems.incidentDate = ctx.t("ops.future_date");
  if (Object.keys(problems).length) fail(422, problems);
  return {
    incidentTypeId: kind._id,
    subject,
    description,
    incidentDate: new Date(body.incidentDate).toISOString(),
    document: docs(body.document),
    address: body.address?.fullAddress ? { fullAddress: String(body.address.fullAddress) } : null,
    location: Number.isFinite(body.latitude) && Number.isFinite(body.longitude) ? { type: "Point", coordinates: [body.longitude, body.latitude] } : null,
  };
}

function respond(ctx) {
  const row = findIncident(ctx, String(ctx.body.incidentReportId ?? ""));
  if (row.status === "close") fail(400, ctx.t("ops.locked"));
  if (ctx.user.userType === SITE_MANAGEMENT && !(row.assignType === 6 && row.assignedTo.includes(ctx.user._id))) fail(403, ctx.t("ops.permission_denied"));
  if (COMPANY_SIDE.includes(ctx.user.userType) && row.assignType === 6) fail(403, ctx.t("ops.permission_denied"));
  if (ctx.user.userType === COMPANY_ROLE && row.assignType === 4 && row.assignedToRoleId !== ctx.user.roleId && !row.assignedTo.includes(ctx.user._id)) fail(403, "Only the assigned role can respond.");
  const action = String(ctx.body.action ?? "");
  if (!["underInvestigation", "close"].includes(action)) fail(422, { action: "Choose an action." });
  const response = String(ctx.body.response ?? "").trim();
  if (response.length < 2 || response.length > 1000) fail(422, { response: "Response must be 2 to 1000 characters." });
  row.companyResponse.push({ action, response, document: docs(ctx.body.document), createdAt: nowIso() });
  row.status = action;
  row.updatedAt = nowIso();
  return { message: "ops.saved", data: incidentRow(ctx.db, row) };
}

const incidentRoutes = [
  {
    method: "GET",
    path: "/incident-report/list-incident-reports",
    auth: EVERYONE,
    permissions: role("incident_report_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, incidentsFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => incidentRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/incident-report/get-incident-report-details",
    auth: EVERYONE,
    permissions: role("incident_report_list"),
    handler(ctx) {
      return { message: "ops.details_found", data: incidentRow(ctx.db, findIncident(ctx, String(ctx.query.incidentReportId ?? ""))) };
    },
  },
  {
    method: "POST",
    path: "/incident-report/add-incident-report",
    auth: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    handler(ctx) {
      const form = checkIncidentForm(ctx);
      const site = siteOf(ctx.db, ctx.user);
      const row = {
        _id: newId(),
        companyId: companyOf(ctx.user),
        ...form,
        createdByType: ctx.user.userType,
        reportType: ctx.user.userType,
        createdById: ctx.user._id,
        siteManagementId: site,
        guardId: ctx.user.userType === GUARD ? ctx.user._id : null,
        siteSupervisorId: ctx.user.userType === SITE_SUPERVISOR ? ctx.user._id : null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        status: "pending",
        siteStatus: "pending",
        companyResponse: [],
        siteResponse: [],
        assignType: null,
        assignedTo: [],
        assignedToRoleId: null,
        assignments: [],
        isDeleted: 0,
      };
      ops(ctx.db).incidents.push(row);
      return { message: "ops.added", data: incidentRow(ctx.db, row) };
    },
  },
  {
    method: "PUT",
    path: "/incident-report/update-incident-report",
    auth: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    handler(ctx) {
      const row = findIncident(ctx, String(ctx.body.incidentReportId ?? ""));
      if (row.createdById !== ctx.user._id) fail(403, ctx.t("ops.not_owner"));
      if (!untouched(row)) fail(400, ctx.t("ops.locked"));
      Object.assign(row, checkIncidentForm(ctx), { updatedAt: nowIso() });
      return { message: "ops.saved", data: incidentRow(ctx.db, row) };
    },
  },
  {
    method: "DELETE",
    path: "/incident-report/delete-incident-report",
    auth: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    handler(ctx) {
      const row = findIncident(ctx, String(ctx.query.incidentReportId ?? ctx.body.incidentReportId ?? ""));
      if (row.createdById !== ctx.user._id) fail(403, ctx.t("ops.not_owner"));
      if (!untouched(row)) fail(400, ctx.t("ops.locked"));
      row.isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
  {
    method: "POST",
    path: "/incident-report/add-company-incident-response",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("incident_report_list", "incident_report_add_edit_responce"),
    handler: respond,
  },
  {
    method: "PUT",
    path: "/incident-report/update-company-incident-response",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("incident_report_list", "incident_report_add_edit_responce"),
    handler: respond,
  },
  {
    method: "POST",
    path: "/incident-report/assign-incident-report",
    auth: COMPANY_SIDE,
    permissions: role("incident_report_list", "incident_report_assign"),
    handler(ctx) {
      const { body, db } = ctx;
      const row = findIncident(ctx, String(body.incidentReportId ?? ""));
      if (row.assignType) fail(400, "This report is already assigned.");
      const type = Number(body.assignType);
      if (type === 4) {
        if (!db.roles.some((entry) => entry._id === body.assignToRoleId && entry.companyId === companyOf(ctx.user))) fail(422, { assignToRoleId: "Choose a role." });
        Object.assign(row, { assignType: 4, assignedToRoleId: body.assignToRoleId, assignedTo: (body.assignToUserIds ?? []).filter((id) => OBJECT_ID.test(id)) });
      } else if (type === 6) {
        if (!(db.sites ?? []).some((entry) => entry._id === body.assignToSiteManagementId)) fail(422, { assignToSiteManagementId: "Choose a site." });
        if (row.createdByType === 6) fail(400, "Site management cannot be given its own report.");
        Object.assign(row, { assignType: 6, assignedToRoleId: null, assignedTo: [body.assignToSiteManagementId] });
      } else fail(422, { assignType: "Choose who gets it." });
      row.assignments.push({ action: "ASSIGNED", createdAt: nowIso(), assignedBy: ctx.user._id, assignedTo: row.assignedTo, assignedToRoleName: roleName(db, row.assignedToRoleId), assignmentNotes: body.assignmentNotes ?? "" });
      return { message: "ops.assigned", data: incidentRow(db, row) };
    },
  },
  {
    method: "GET",
    path: "/incident-report/incident-assignment-history",
    auth: COMPANY_SIDE,
    permissions: role("incident_report_list", "incident_report_history"),
    handler(ctx) {
      const row = findIncident(ctx, String(ctx.query.incidentReportId ?? ""));
      return {
        message: "ops.list_found",
        data: row.assignments.map((entry) => ({
          ...entry,
          assignedBy: ref(ctx.db, entry.assignedBy),
          assignedTo: (entry.assignedTo ?? []).map((id) => ref(ctx.db, id)),
          previousAssignee: [],
        })),
      };
    },
  },
  {
    method: "GET",
    path: "/incident-types/active",
    auth: EVERYONE,
    handler(ctx) {
      const company = companyOf(ctx.user);
      return { message: "ops.list_found", data: ops(ctx.db).incidentTypes.filter((entry) => entry.companyId === company && entry.isActive === 1).map(({ _id, title }) => ({ _id, title })) };
    },
  },
];

/* Roles and their people (incident and complaint pickers) ------------------------------------- */

const roleRoutes = [
  {
    method: "GET",
    path: "/common/roles-list",
    auth: [ADMIN, COMPANY, COMPANY_ROLE],
    handler: withAdmin("GET", "/common/roles-list", (ctx) => {
      const company = companyOf(ctx.user);
      const key = ctx.query.module === "complain" ? "complaint_list" : "incident_report_list";
      const rows = ctx.db.roles.filter((entry) => entry.companyId === company && entry.status === 1);
      return { message: "ops.list_found", data: rows.map((entry) => ({ _id: entry._id, roleName: entry.name, hasIncidentReportPermission: entry.permissions.includes(key) })) };
    }),
  },
  {
    method: "GET",
    path: "/common/role-users",
    auth: [ADMIN, COMPANY, COMPANY_ROLE],
    handler: withAdmin("GET", "/common/role-users", (ctx) => {
      const company = companyOf(ctx.user);
      const rows = allPeople(ctx.db).filter((person) => person.userType === COMPANY_ROLE && person.companyId === company && person.roleId === ctx.query.roleId && person.isActive === 1 && person.isDeleted === 0);
      return { message: "ops.list_found", data: rows.map((person) => ({ _id: person._id, name: person.name, email: person.email })) };
    }),
  },
];

/* Visitors ------------------------------------------------------------------------------------- */

function visitorsFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).visitors.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.siteManagementId === user._id);
  if (OBJECT_ID.test(query.siteId ?? "")) rows = rows.filter((row) => row.siteManagementId === query.siteId);
  if (OBJECT_ID.test(query.guardId ?? "")) rows = rows.filter((row) => row.guardId === query.guardId);
  // The backend needs both ends of the range.
  if (query.fromDate && query.toDate) rows = rows.filter((row) => inDays(row.checkIn, query.fromDate, query.toDate));
  rows = rows.filter((row) => matches(query.search, row.name, row.visitorPassId, row.mobile));
  return rows.sort(newest("checkIn"));
}

const visitorRow = (db, row, full = false) => {
  const { civilId, passportNumber, civilIdImages, passportImages, movementHistory, ...rest } = row;
  void movementHistory;
  return {
    ...rest,
    ...(full ? { civilId, passportNumber, civilIdImages, passportImages } : {}),
    site: ref(db, row.siteManagementId),
    guard: ref(db, row.guardId),
  };
};

function findVisitor(ctx, id) {
  const row = visitorsFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

const visitorRoutes = [
  {
    method: "GET",
    path: "/visitor/get-visitors",
    auth: EVERYONE,
    permissions: role("visitor_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, visitorsFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => visitorRow(ctx.db, row)), meta };
    },
  },
];

const visitorDynamic = [
  {
    method: "GET",
    pattern: new RegExp(`^/visitor/visitor-details/${ID}$`),
    auth: EVERYONE,
    permissions: role("visitor_list"),
    handler: (ctx) => ({ message: "ops.details_found", data: { visitor: visitorRow(ctx.db, findVisitor(ctx, ctx.params.id), true) } }),
  },
  {
    method: "GET",
    pattern: new RegExp(`^/visitor/scan-history/${ID}$`),
    auth: EVERYONE,
    handler(ctx) {
      const row = findVisitor(ctx, ctx.params.id);
      return { message: "ops.list_found", data: { visitor: visitorRow(ctx.db, row), movementHistory: row.movementHistory.map((entry) => ({ ...entry, scannedBy: ref(ctx.db, entry.scannedBy) })) } };
    },
  },
  {
    method: "DELETE",
    pattern: new RegExp(`^/visitor/delete-visitor/${ID}$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("visitor_list", "visitor_delete"),
    handler(ctx) {
      findVisitor(ctx, ctx.params.id).isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
  {
    method: "GET",
    pattern: /^\/visitor\/export$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("visitor_list"),
    handler: (ctx) =>
      exportFile(ctx, "visitors", "Pass,Name,Site,Check in,Check out", visitorsFor(ctx).map((row) => [row.visitorPassId, row.name, ref(ctx.db, row.siteManagementId)?.name, row.checkIn, row.checkOut])),
  },
];

/* Incident export (no permission on the server) ----------------------------------------------- */

const incidentDynamic = [
  {
    method: "GET",
    pattern: /^\/incident-report\/export-incident-reports$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler: (ctx) => exportFile(ctx, "incident-reports", "Subject,Site,Status,Reported", incidentsFor(ctx).map((row) => [row.subject, ref(ctx.db, row.siteManagementId)?.name, row.status, row.createdAt])),
  },
];

/* Tasks ---------------------------------------------------------------------------------------- */

const daysOf = (db, taskId) => ops(db).taskDays.filter((day) => day.taskId === taskId && day.isDeleted === 0);

function tasksFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).tasks.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.siteManagementId === user._id);
  if (query.userType) rows = rows.filter((row) => row.userType === Number(query.userType));
  if (OBJECT_ID.test(query.siteId ?? "")) rows = rows.filter((row) => row.siteManagementId === query.siteId);
  if (OBJECT_ID.test(query.guardId ?? "")) rows = rows.filter((row) => row.guardId === query.guardId || row.siteSupervisorId === query.guardId);
  if (query.status) rows = rows.filter((row) => row.status === Number(query.status));
  if (query.type) rows = rows.filter((row) => row.type === Number(query.type));
  if (query.pendingApproval === "0") rows = rows.filter((row) => daysOf(db, row._id).some((day) => day.status === 3 && day.isApproved !== 1));
  if (query.startDate) rows = rows.filter((row) => ymd(row.endDate) >= query.startDate);
  if (query.endDate) rows = rows.filter((row) => ymd(row.startDate) <= query.endDate);
  rows = rows.filter((row) => matches(query.search, row.title));
  return rows.sort(newest("createdAt"));
}

/** "DD-MM-YYYY" in Kuwait, as the backend writes the schedule label. */
const labelDay = (iso) => new Date(Date.parse(iso) + ZONE_OFFSET).toISOString().slice(0, 10).split("-").reverse().join("-");

function taskRow(db, row) {
  const days = daysOf(db, row._id);
  const site = ref(db, row.siteManagementId);
  // The backend adds the schedule (site and dates) and a label made from it.
  const scheduleObj = row.scheduleId ? { _id: row.scheduleId, siteInfo: { name: site?.name ?? "" }, fromDate: row.startDate, toDate: row.endDate } : null;
  return {
    ...row,
    scheduleObj,
    scheduleLabel: scheduleObj ? `${scheduleObj.siteInfo.name} | ${labelDay(row.startDate)} to ${labelDay(row.endDate)}` : "",
    guard: ref(db, row.guardId),
    siteSupervisor: ref(db, row.siteSupervisorId),
    createdBy: ref(db, row.createdBy),
    scheduledTaskCount: days.length,
    pendingApprovalCount: days.filter((day) => day.status === 3 && day.isApproved !== 1).length,
    hasStartedScheduledTasks: days.some((day) => day.status !== 1),
  };
}

function findTask(ctx, id) {
  const row = tasksFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

function findDay(ctx, id) {
  const day = ops(ctx.db).taskDays.find((entry) => entry._id === id && entry.isDeleted === 0);
  if (!day) fail(404, ctx.t("ops.not_found"));
  findTask(ctx, day.taskId);
  return day;
}

/** The days a task brings: once one day, daily every day, weekly the chosen weekdays (at most 40). */
function makeDays(task) {
  const out = [];
  const start = ymd(task.startDate);
  const end = task.type === 3 ? start : ymd(task.endDate);
  for (let day = start; day <= end && out.length < 40; day = new Date(Date.parse(`${day}T00:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10)) {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (task.type === 2 && !task.daysOfWeek.includes(weekday)) continue;
    out.push({ _id: newId(), taskId: task._id, startDate: new Date(Date.parse(`${day}T06:00:00Z`) - ZONE_OFFSET).toISOString(), endDate: new Date(Date.parse(`${day}T14:00:00Z`) - ZONE_OFFSET).toISOString(), status: 1, isApproved: 0, approvedAt: null, skipReason: "", attempts: [], isDeleted: 0 });
  }
  return out;
}

const taskRoutes = [
  {
    method: "GET",
    path: "/task/get-task",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("task_main_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, tasksFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => taskRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/task/get-task-details",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    permissions: role("task_main_list", "task_scheduled_list"),
    handler(ctx) {
      const { db, query } = ctx;
      const task = findTask(ctx, String(query.taskId ?? ""));
      let rows = daysOf(db, task._id);
      if (query.status === "incomplete") rows = rows.filter((day) => day.status !== 3);
      else if (query.status) rows = rows.filter((day) => day.status === Number(query.status));
      if (query.isApproved === "0") rows = rows.filter((day) => day.status === 3 && day.isApproved !== 1);
      if (query.isApproved === "1") rows = rows.filter((day) => day.isApproved === 1);
      if (query.startDate || query.endDate) rows = rows.filter((day) => inDays(day.startDate, query.startDate, query.endDate));
      rows.sort((a, b) => a.startDate.localeCompare(b.startDate));
      const { data, meta } = paging(query, rows);
      const taskRef = { _id: task._id, title: task.title, type: task.type, userType: task.userType, guardId: task.guardId, siteSupervisorId: task.siteSupervisorId, createdBy: ref(db, task.createdBy), startDate: task.startDate, endDate: task.endDate };
      return { message: "ops.list_found", data: data.map((day) => ({ ...day, task: taskRef, guard: ref(db, task.guardId ?? task.siteSupervisorId) })), meta };
    },
  },
  {
    method: "POST",
    path: "/task/task-add-update",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler(ctx) {
      const { db, body, user } = ctx;
      const editing = OBJECT_ID.test(String(body.taskId ?? ""));
      needs(ctx, "task_main_list", editing ? "task_main_update" : "task_main_add");
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      const problems = {};
      if (title.length < 5 || title.length > 100) problems.title = "Title must be 5 to 100 characters.";
      if (description.length < 10 || description.length > 1000) problems.description = "Description must be 10 to 1000 characters.";
      if (![1, 2, 3].includes(Number(body.type))) problems.type = "Choose a type.";
      if (!body.startDate) problems.startDate = "Start date is required.";
      if (Number(body.type) !== 3 && !body.endDate) problems.endDate = "End date is required.";
      if (Number(body.type) === 2 && !(Array.isArray(body.daysOfWeek) && body.daysOfWeek.length)) problems.daysOfWeek = "Choose at least one day.";
      const assignee = body.guardId || body.siteSupervisorId;
      if (!OBJECT_ID.test(String(assignee ?? ""))) problems[body.siteSupervisorId !== undefined ? "siteSupervisorId" : "guardId"] = "Choose who does it.";
      if (Object.keys(problems).length) fail(422, problems);
      const person = allPeople(db).find((entry) => entry._id === assignee);
      const fields = {
        title,
        description,
        type: Number(body.type),
        priority: Number(body.priority) || 2,
        userType: body.siteSupervisorId ? 8 : 5,
        guardId: body.siteSupervisorId ? null : assignee,
        siteSupervisorId: body.siteSupervisorId ? assignee : null,
        startDate: new Date(Date.parse(`${String(body.startDate).slice(0, 10)}T00:00:00Z`) - ZONE_OFFSET).toISOString(),
        endDate: new Date(Date.parse(`${String(Number(body.type) === 3 ? body.startDate : body.endDate).slice(0, 10)}T00:00:00Z`) - ZONE_OFFSET).toISOString(),
        daysOfWeek: Number(body.type) === 2 ? body.daysOfWeek.map(Number) : [],
        scheduleId: body.scheduleId ?? null,
      };
      if (editing) {
        const task = findTask(ctx, body.taskId);
        const removed = new Set(Array.isArray(body.removeTaskDocument) ? body.removeTaskDocument : []);
        Object.assign(task, fields, { taskDocument: [...task.taskDocument.filter((file) => !removed.has(file._id)), ...docs(body.taskDocument)] });
        return { message: "ops.saved", data: taskRow(db, task) };
      }
      const task = {
        _id: newId(),
        companyId: companyOf(user),
        siteManagementId: user.userType === SITE_MANAGEMENT ? user._id : (person?.siteManagementId ?? person?.supervisor?.siteManagementIds?.[0] ?? null),
        ...fields,
        status: 1,
        createdBy: user._id,
        createdAt: nowIso(),
        taskDocument: docs(body.taskDocument),
        isDeleted: 0,
      };
      ops(db).tasks.push(task);
      ops(db).taskDays.push(...makeDays(task));
      return { message: "ops.added", data: taskRow(db, task) };
    },
  },
  {
    method: "DELETE",
    path: "/task/delete-task",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("task_main_list", "task_main_delete"),
    handler(ctx) {
      const task = findTask(ctx, String(ctx.query._id ?? ""));
      task.isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
  {
    method: "PUT",
    path: "/task/update-task-status",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler(ctx) {
      const task = findTask(ctx, String(ctx.body.taskId ?? ""));
      task.status = task.status === 1 ? 2 : 1;
      return { message: "ops.status_changed", data: taskRow(ctx.db, task) };
    },
  },
  {
    method: "PUT",
    path: "/task/approve-scheduled-task",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler(ctx) {
      const { body } = ctx;
      const day = findDay(ctx, String(body.scheduledTaskId ?? ""));
      if (Number(body.isApproved) === 1) {
        if (day.status !== 3) fail(400, ctx.t("ops.wrong_state"));
        Object.assign(day, { isApproved: 1, approvedAt: nowIso() });
      } else if (body.cancelSkipped === true) {
        if (![1, 4].includes(day.status)) fail(400, ctx.t("ops.wrong_state"));
        day.status = 4;
      } else if (body.rescheduleDate) {
        const reason = String(body.rescheduleReason ?? "").trim();
        if (reason.length < 10 || reason.length > 250) fail(422, { rescheduleReason: "Reason must be 10 to 250 characters." });
        const moved = new Date(Date.parse(`${body.rescheduleDate}T06:00:00Z`) - ZONE_OFFSET).toISOString();
        Object.assign(day, { status: 5 });
        ops(ctx.db).taskDays.push({ ...day, _id: newId(), status: 1, isApproved: 0, attempts: [], startDate: moved, endDate: new Date(Date.parse(moved) + 8 * HOUR).toISOString(), rescheduledFromDate: day.startDate });
      } else fail(422, { isApproved: "Nothing to do." });
      return { message: "ops.saved" };
    },
  },
  {
    method: "DELETE",
    path: "/task/delete-scheduled-task",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("task_main_list", "task_scheduled_list", "task_scheduled_delete"),
    handler(ctx) {
      findDay(ctx, String(ctx.query._id ?? "")).isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
  {
    method: "GET",
    path: "/task/active-schedules",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler(ctx) {
      const today = new Date(Date.now() + ZONE_OFFSET).toISOString().slice(0, 10);
      const current = (row) => row.isDeleted !== 1 && row.isCancel !== 2 && new Date(Date.parse(row.toDate) + ZONE_OFFSET).toISOString().slice(0, 10) >= today;
      const schedules = (ctx.db.companyTime?.schedules ?? []).filter((row) => row.assigneeId === ctx.query.guardId && current(row));
      // Like the backend: "Site | 01-Dec-2026 → 31-Dec-2026".
      const month = (iso) => {
        const [y, m, d] = new Date(Date.parse(iso) + ZONE_OFFSET).toISOString().slice(0, 10).split("-");
        return `${d}-${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[Number(m) - 1]}-${y}`;
      };
      const label = (row) => `${ref(ctx.db, row.siteManagementId)?.name ?? "Unknown Site"} | ${month(row.fromDate)} → ${month(row.toDate)}`;
      const data = schedules.map((row) => ({ scheduleId: row._id, label: label(row), fromDate: row.fromDate, toDate: row.toDate }));
      return { message: "ops.list_found", data };
    },
  },
];

const taskDynamic = [
  {
    method: "GET",
    pattern: /^\/task\/export-task-summary$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler: (ctx) => exportFile(ctx, "tasks", "Title,Assignee,Start,End", tasksFor({ ...ctx, query: { ...ctx.query, siteId: ctx.query.siteManagementId } }).map((row) => [row.title, ref(ctx.db, row.guardId ?? row.siteSupervisorId)?.name, row.startDate, row.endDate])),
  },
  {
    method: "GET",
    pattern: /^\/task\/export-scheduled-task-detail$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    handler(ctx) {
      const task = findTask(ctx, String(ctx.query.taskId ?? ""));
      return exportFile(ctx, "task-days", "Day,Status", daysOf(ctx.db, task._id).map((day) => [day.startDate, day.status]));
    },
  },
];

/* Complaints ----------------------------------------------------------------------------------- */

const holderIsMe = (row, user) =>
  (row.assignType === 4 && user.userType === COMPANY_ROLE && (row.assignToRoleId === user.roleId || row.assignToUserIds.includes(user._id))) ||
  (row.assignType === 6 && user.userType === SITE_MANAGEMENT && row.assignToSiteManagementId === user._id) ||
  (row.assignType === 8 && user.userType === SITE_SUPERVISOR && row.assignToUserIds.includes(user._id));

function complaintsFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).complaints.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) {
    rows =
      query.listScope === "assigned"
        ? rows.filter((row) => row.assignType === 6 && row.assignToSiteManagementId === user._id && row.complainType === (Number(query.userType) === 8 ? 3 : 1))
        : query.listScope === "own"
          ? rows.filter((row) => row.userId === user._id)
          : rows.filter((row) => row.userId === user._id || (row.assignType === 6 && row.assignToSiteManagementId === user._id));
  }
  if (user.userType === COMPANY_ROLE) rows = rows.filter((row) => row.reviewStatus !== 0 && holderIsMe(row, user));
  if (query.complainType) rows = rows.filter((row) => row.complainType === Number(query.complainType));
  if (query.creatorUserType) rows = rows.filter((row) => row.complainType === (Number(query.creatorUserType) === 6 ? 2 : 3));
  if (query.status) rows = rows.filter((row) => row.status === Number(query.status));
  if (query.reviewStatus) rows = rows.filter((row) => row.reviewStatus === Number(query.reviewStatus));
  if (query.priority) rows = rows.filter((row) => row.priority === Number(query.priority));
  if (OBJECT_ID.test(query.siteId ?? "")) rows = rows.filter((row) => row.siteManagementId === query.siteId);
  if (query.fromDate || query.toDate) rows = rows.filter((row) => inDays(row.createdAt, query.fromDate, query.toDate));
  rows = rows.filter((row) => matches(query.search, row.subject, row.description));
  return rows.sort(newest("createdAt"));
}

function complaintRow(db, row, user, full = false) {
  const open = row.status !== 2 && row.status !== 3;
  const owner = isOwner(user);
  const hasHolder = Boolean(row.assignType);
  return {
    ...row,
    user: ref(db, row.userId),
    assignToRoleData: row.assignToRoleId ? { _id: row.assignToRoleId, roleName: roleName(db, row.assignToRoleId) } : null,
    assignToUsersData: row.assignToUserIds.map((id) => ref(db, id)),
    assignToSiteManagementData: ref(db, row.assignToSiteManagementId),
    assignToSiteSupervisorData: row.assignType === 8 ? ref(db, row.assignToUserIds[0]) : null,
    canApprove: owner && row.reviewStatus === 0,
    canReply: open && row.reviewStatus !== 0 && hasHolder && holderIsMe(row, user),
    canReassign: open && row.reviewStatus !== 0 && (owner || holderIsMe(row, user)),
    companyViewOnly: row.reviewStatus === 2 && !hasHolder,
    history: full ? row.history.map((entry) => ({ ...entry, actionBy: ref(db, entry.actionBy), actionAssign: ref(db, entry.actionAssign) })) : undefined,
  };
}

function findComplaint(ctx, id) {
  const row = complaintsFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

function checkComplaintForm(ctx) {
  const subject = String(ctx.body.subject ?? "").trim();
  const description = String(ctx.body.description ?? "").trim();
  const problems = {};
  if (subject.length < 2 || subject.length > 50 || !/^[\p{L}\p{M}0-9\s]+$/u.test(subject)) problems.subject = "Subject must be 2 to 50 letters, digits or spaces.";
  if (description.length < 5 || description.length > 255) problems.description = "Description must be 5 to 255 characters.";
  if (![1, 2, 3, 4].includes(Number(ctx.body.priority))) problems.priority = "Choose a priority.";
  if (Object.keys(problems).length) fail(422, problems);
  return { subject, description, priority: Number(ctx.body.priority) };
}

function assignComplaintTo(ctx, row, action) {
  const { body, db } = ctx;
  const type = Number(body.assignType);
  if (![4, 6, 8].includes(type)) fail(422, { assignType: "Choose who gets it." });
  const target = String(body.assignTo ?? "");
  if (type === 4 && !db.roles.some((entry) => entry._id === target && entry.companyId === companyOf(ctx.user))) fail(422, { assignTo: "Choose a role." });
  Object.assign(row, {
    assignType: type,
    assignToRoleId: type === 4 ? target : null,
    assignToSiteManagementId: type === 6 ? target : null,
    assignToUserIds: type === 8 ? [target] : (body.assignToUserIds ?? []).filter((id) => OBJECT_ID.test(id)),
    assignmentNotes: String(body.assignmentNotes ?? ""),
  });
  row.history.push({ action, actionBy: ctx.user._id, actionAssign: type === 4 ? null : target, assignmentNotes: row.assignmentNotes, createdAt: nowIso() });
}

const complaintRoutes = [
  {
    method: "GET",
    path: "/complain/get-complain",
    auth: EVERYONE,
    permissions: role("complaint_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, complaintsFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => complaintRow(ctx.db, row, ctx.user)), meta };
    },
  },
  {
    method: "GET",
    path: "/complain/get-complain-one-details",
    auth: EVERYONE,
    permissions: role("complaint_list", "complaint_view_details"),
    handler: (ctx) => ({ message: "ops.details_found", data: complaintRow(ctx.db, findComplaint(ctx, String(ctx.query.complainId ?? "")), ctx.user, true) }),
  },
  {
    method: "POST",
    path: "/complain/add-complain",
    auth: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    handler(ctx) {
      const form = checkComplaintForm(ctx);
      const data = ops(ctx.db);
      const row = {
        _id: newId(),
        companyId: companyOf(ctx.user),
        complainNumber: `CMP-${1100 + data.complaints.length + 1}`,
        ...form,
        status: 0,
        reviewStatus: 0,
        complainType: ctx.user.userType === SITE_MANAGEMENT ? 2 : ctx.user.userType === SITE_SUPERVISOR ? 3 : 1,
        userId: ctx.user._id,
        siteManagementId: siteOf(ctx.db, ctx.user),
        assignType: null,
        assignToRoleId: null,
        assignToUserIds: [],
        assignToSiteManagementId: null,
        assignmentNotes: "",
        reply: "",
        documents: docs(ctx.body.complainDocument),
        replyDocuments: [],
        history: [{ action: "COMPLAINT_CREATED", actionBy: ctx.user._id, createdAt: nowIso(), toStatus: 0 }],
        createdAt: nowIso(),
        isDeleted: 0,
      };
      data.complaints.push(row);
      return { message: "ops.added", data: complaintRow(ctx.db, row, ctx.user) };
    },
  },
  {
    method: "PUT",
    path: "/complain/update-complain",
    auth: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    handler(ctx) {
      const row = findComplaint(ctx, String(ctx.body.complainId ?? ""));
      if (row.userId !== ctx.user._id) fail(403, ctx.t("ops.not_owner"));
      if (row.reviewStatus !== 0) fail(400, ctx.t("ops.locked"));
      const removed = new Set(Array.isArray(ctx.body.removecomplainDocument) ? ctx.body.removecomplainDocument : []);
      Object.assign(row, checkComplaintForm(ctx), { documents: [...row.documents.filter((file) => !removed.has(file._id)), ...docs(ctx.body.complainDocument)] });
      row.history.push({ action: "COMPLAINT_UPDATED", actionBy: ctx.user._id, createdAt: nowIso() });
      return { message: "ops.saved", data: complaintRow(ctx.db, row, ctx.user) };
    },
  },
  {
    method: "DELETE",
    path: "/complain/delete-complain",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    permissions: role("complaint_list", "complaint_delete"),
    handler(ctx) {
      const row = findComplaint(ctx, String(ctx.query.complainId ?? ""));
      if (!COMPANY_SIDE.includes(ctx.user.userType) && (row.userId !== ctx.user._id || row.reviewStatus !== 0)) fail(400, ctx.t("ops.locked"));
      row.isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
  {
    method: "PUT",
    path: "/complain/update-complain-status",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("complaint_list", "complaint_reply"),
    handler(ctx) {
      const row = findComplaint(ctx, String(ctx.body.complainId ?? ""));
      if (!complaintRow(ctx.db, row, ctx.user).canReply) fail(403, ctx.t("ops.permission_denied"));
      const status = Number(ctx.body.status);
      if (![1, 2].includes(status)) fail(422, { status: "Choose the status." });
      const reply = String(ctx.body.reply ?? "").trim();
      if (reply && (reply.length < 2 || reply.length > 255)) fail(422, { reply: "Reply must be 2 to 255 characters." });
      row.history.push({ action: reply ? "REPLY_AND_STATUS_CHANGED" : "STATUS_CHANGED", actionBy: ctx.user._id, fromStatus: row.status, toStatus: status, reply, createdAt: nowIso() });
      Object.assign(row, { status, reply: reply || row.reply, replyDocuments: [...row.replyDocuments, ...docs(ctx.body.replyDocument)] });
      return { message: "ops.saved", data: complaintRow(ctx.db, row, ctx.user) };
    },
  },
  {
    method: "PUT",
    path: "/complain/approve-complain",
    auth: [COMPANY],
    handler(ctx) {
      const row = findComplaint(ctx, String(ctx.body.complainId ?? ""));
      if (row.reviewStatus !== 0) fail(400, ctx.t("ops.wrong_state"));
      assignComplaintTo(ctx, row, "APPROVED");
      row.reviewStatus = 1;
      return { message: "ops.assigned", data: complaintRow(ctx.db, row, ctx.user) };
    },
  },
  {
    method: "PUT",
    path: "/complain/reassign-complain",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT],
    permissions: role("complaint_list", "complaint_reply"),
    handler(ctx) {
      const row = findComplaint(ctx, String(ctx.body.complainId ?? ""));
      if (!complaintRow(ctx.db, row, ctx.user).canReassign) fail(403, ctx.t("ops.permission_denied"));
      assignComplaintTo(ctx, row, "REASSIGNED");
      return { message: "ops.assigned", data: complaintRow(ctx.db, row, ctx.user) };
    },
  },
];

const complaintDynamic = [
  {
    method: "GET",
    pattern: /^\/complain\/export-complain$/,
    auth: COMPANY_SIDE,
    permissions: role("complaint_list"),
    handler: (ctx) => exportFile(ctx, "complaints", "Number,Subject,Status,Filed", complaintsFor(ctx).map((row) => [row.complainNumber, row.subject, row.status, row.createdAt])),
  },
];

/* Notes ---------------------------------------------------------------------------------------- */

function notesFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  const type = Number.parseInt(query.userType, 10);
  let rows = ops(db).notes.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.siteManagementId === user._id);
  if (type) rows = rows.filter((row) => ([3, 4].includes(type) ? [3, 4].includes(row.createdByType) : row.createdByType === type));
  else rows = rows.filter((row) => row.createdBy === user._id);
  rows = rows.filter((row) => matches(query.search, row.title, row.description));
  return rows.sort(newest("createdAt"));
}

const noteRow = (db, row) => ({ ...row, createdBy: ref(db, row.createdBy), createdByName: ref(db, row.createdBy)?.name ?? "", siteName: ref(db, row.siteManagementId)?.name ?? "" });

const noteRoutes = [
  {
    method: "GET",
    path: "/note/get-notes",
    auth: [...ADMINS, ...EVERYONE],
    handler: withAdmin("GET", "/note/get-notes", (ctx) => {
      const { data, meta } = paging(ctx.query, notesFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => noteRow(ctx.db, row)), meta };
    }),
  },
  {
    method: "POST",
    path: "/note/note-add-update",
    auth: [...ADMINS, ...EVERYONE],
    handler: withAdmin("POST", "/note/note-add-update", (ctx) => {
      const { db, body, user } = ctx;
      const title = String(body.title ?? "").trim();
      if (!title || title.length > 255) fail(422, { title: title ? "Title cannot exceed 255 characters." : "Title is required." });
      if (body.noteId) {
        const row = ops(db).notes.find((entry) => entry._id === String(body.noteId) && entry.isDeleted === 0);
        if (!row) fail(404, ctx.t("ops.not_found"));
        if (row.createdBy !== user._id) fail(404, ctx.t("ops.not_found"));
        Object.assign(row, { title, description: String(body.description ?? ""), document: docs(body.document) });
        return { message: "ops.saved", data: noteRow(db, row) };
      }
      const row = {
        _id: newId(),
        title,
        description: String(body.description ?? ""),
        createdBy: user._id,
        createdByType: user.userType,
        companyId: companyOf(user),
        siteManagementId: [SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD].includes(user.userType) ? siteOf(db, user) : null,
        document: docs(body.document),
        createdAt: nowIso(),
        isDeleted: 0,
      };
      ops(db).notes.push(row);
      return { message: "ops.added", data: noteRow(db, row) };
    }),
  },
  {
    method: "DELETE",
    path: "/note/delete-note",
    auth: [...ADMINS, ...EVERYONE],
    handler: withAdmin("DELETE", "/note/delete-note", (ctx) => {
      const row = ops(ctx.db).notes.find((entry) => entry._id === String(ctx.query.noteId ?? "") && entry.createdBy === ctx.user._id && entry.isDeleted === 0);
      if (!row) fail(404, ctx.t("ops.not_found"));
      row.isDeleted = 1;
      return { message: "ops.deleted" };
    }),
  },
];

/* Deliveries ----------------------------------------------------------------------------------- */

function deliveriesFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).deliveries.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.siteManagementId === user._id);
  if (query.status) rows = rows.filter((row) => row.status === Number(query.status));
  if (OBJECT_ID.test(query.deliveryType ?? "")) rows = rows.filter((row) => row.deliveryType === query.deliveryType);
  if (OBJECT_ID.test(query.siteManagementId ?? "")) rows = rows.filter((row) => row.siteManagementId === query.siteManagementId);
  if (query.fromDate || query.toDate) rows = rows.filter((row) => inDays(row.createdAt, query.fromDate, query.toDate));
  rows = rows.filter((row) => contains(query.search, row.comment));
  return rows.sort(newest("createdAt"));
}

function deliveryRow(db, row) {
  const kind = ops(db).deliveryTypes.find((entry) => entry._id === row.deliveryType);
  return {
    ...row,
    guardId: ref(db, row.guardId),
    siteManagementId: ref(db, row.siteManagementId),
    createdById: ref(db, row.createdById),
    deliveryType: kind ? { _id: kind._id, title: kind.title } : null,
    activities: row.activities.map((entry) => ({ ...entry, actorId: ref(db, entry.actorId) })),
  };
}

function findDelivery(ctx, id) {
  const row = deliveriesFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

function kindsFor(ctx) {
  const company = companyOf(ctx.user);
  let rows = ops(ctx.db).deliveryTypes.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (ctx.query.isActive === "1" || ctx.query.isActive === "2") rows = rows.filter((row) => row.isActive === Number(ctx.query.isActive));
  return rows.filter((row) => contains(ctx.query.search, row.title.en, row.title.ar));
}

function checkKind(ctx, id) {
  const title = ctx.body.title ?? {};
  const problems = {};
  for (const lang of ["en", "ar", "hi", "ur"]) {
    const name = String(title[lang] ?? "").trim();
    if (name.length < 2 || name.length > 50 || !/^(?=.*\p{L})[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name)) problems[`title.${lang}`] = "Name must be 2 to 50 letters or digits.";
  }
  if (Object.keys(problems).length) fail(422, problems);
  if (kindsFor({ ...ctx, query: {} }).some((row) => row._id !== id && row.title.en.toLowerCase() === String(title.en).trim().toLowerCase())) fail(422, { "title.en": ctx.t("ops.duplicate") });
  return Object.fromEntries(["en", "ar", "hi", "ur"].map((lang) => [lang, String(title[lang]).trim()]));
}

const deliveryRoutes = [
  {
    method: "GET",
    path: "/delivery/list",
    auth: EVERYONE,
    permissions: role("delivery_list"),
    handler(ctx) {
      const limit = Math.min(Math.max(Number.parseInt(ctx.query.limit, 10) || 10, 1), 100);
      const { data, meta } = paging({ ...ctx.query, limit }, deliveriesFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => deliveryRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/delivery/details",
    auth: EVERYONE,
    permissions: role("delivery_view"),
    handler: (ctx) => ({ message: "ops.details_found", data: deliveryRow(ctx.db, findDelivery(ctx, String(ctx.query.deliveryId ?? ""))) }),
  },
  {
    method: "POST",
    path: "/delivery/create",
    auth: [GUARD, SITE_MANAGEMENT],
    handler(ctx) {
      const { body, db, user } = ctx;
      const kind = kindsFor({ ...ctx, query: { isActive: "1" } }).find((row) => row._id === body.deliveryType);
      if (!kind) fail(422, { deliveryType: "Choose a valid delivery type." });
      const comment = String(body.comment ?? "").trim();
      if (!comment) fail(422, { comment: "Comment is required." });
      if (comment.length > 2000) fail(422, { comment: "Comment is too long." });
      const documents = docs(body.documents);
      if (documents.length === 0) fail(422, { documents: "Add at least one file." });
      if (!body.expectedAt || Date.parse(body.expectedAt) <= Date.now()) fail(422, { expectedAt: ctx.t("ops.past_date") });
      const created = nowIso();
      const row = {
        _id: newId(),
        companyId: companyOf(user),
        siteManagementId: user._id,
        guardId: null,
        createdById: user._id,
        createdByType: user.userType,
        origin: 2,
        deliveryType: kind._id,
        status: 1,
        comment,
        expectedAt: new Date(body.expectedAt).toISOString(),
        documents,
        activities: [{ action: "created", actorId: user._id, actorType: user.userType, comment: "", documents: [], createdAt: created }],
        closedAt: null,
        createdAt: created,
        isDeleted: 0,
      };
      ops(db).deliveries.push(row);
      return { message: "ops.added", data: deliveryRow(db, row) };
    },
  },
  {
    method: "POST",
    path: "/delivery/review",
    auth: [SITE_MANAGEMENT],
    handler(ctx) {
      const row = findDelivery(ctx, String(ctx.body.deliveryId ?? ""));
      if (row.status !== 3) fail(400, ctx.t("ops.wrong_state"));
      const comment = String(ctx.body.comment ?? "").trim();
      if (!comment) fail(422, { comment: "Comment is required." });
      row.status = 4;
      row.activities.push({ action: "approved", actorId: ctx.user._id, actorType: 6, comment, documents: [], createdAt: nowIso() });
      return { message: "ops.saved", data: deliveryRow(ctx.db, row) };
    },
  },
  {
    method: "POST",
    path: "/delivery/close",
    auth: [SITE_MANAGEMENT],
    handler(ctx) {
      const row = findDelivery(ctx, String(ctx.body.deliveryId ?? ""));
      if (![3, 4].includes(row.status)) fail(400, ctx.t("ops.wrong_state"));
      row.status = 5;
      row.closedAt = nowIso();
      row.activities.push({ action: "completed", actorId: ctx.user._id, actorType: 6, comment: String(ctx.body.comment ?? ""), documents: [], createdAt: row.closedAt });
      return { message: "ops.saved", data: deliveryRow(ctx.db, row) };
    },
  },
  {
    method: "GET",
    path: "/delivery/types",
    auth: EVERYONE,
    permissions: role("delivery_type_list", "delivery_list", "delivery_type_add"),
    anyPermission: true,
    handler(ctx) {
      const { data, meta } = paging(ctx.query, kindsFor(ctx));
      return { message: "ops.list_found", data: data.map(({ _id, title, isActive }) => ({ _id, title, isActive })), meta };
    },
  },
  {
    method: "POST",
    path: "/delivery/types",
    auth: COMPANY_SIDE,
    permissions: role("delivery_type_add"),
    handler(ctx) {
      const row = { _id: newId(), companyId: companyOf(ctx.user), title: checkKind(ctx, null), isActive: 1, isDeleted: 0 };
      ops(ctx.db).deliveryTypes.push(row);
      return { message: "ops.added", data: row };
    },
  },
  {
    method: "PUT",
    path: "/delivery/types",
    auth: COMPANY_SIDE,
    permissions: role("delivery_type_update"),
    handler(ctx) {
      const row = kindsFor({ ...ctx, query: {} }).find((entry) => entry._id === ctx.body._id);
      if (!row) fail(404, ctx.t("ops.not_found"));
      row.title = checkKind(ctx, row._id);
      return { message: "ops.saved", data: row };
    },
  },
  {
    method: "PATCH",
    path: "/delivery/types/status",
    auth: COMPANY_SIDE,
    permissions: role("delivery_type_update"),
    handler(ctx) {
      const id = String(ctx.body.typeId ?? ctx.query.typeId ?? "");
      const row = kindsFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
      if (!row) fail(404, ctx.t("ops.not_found"));
      row.isActive = row.isActive === 1 ? 2 : 1;
      return { message: "ops.status_changed", data: row };
    },
  },
];

/* Assets --------------------------------------------------------------------------------------- */

function assetsFor(ctx) {
  const { db, user, query } = ctx;
  const company = companyOf(user);
  let rows = ops(db).assets.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (user.userType === SITE_MANAGEMENT) rows = rows.filter((row) => row.currentSiteIds.includes(user._id));
  if (OBJECT_ID.test(query.category ?? "")) rows = rows.filter((row) => row.category === query.category);
  if (query.status) rows = rows.filter((row) => row.status === Number(query.status));
  if (query.condition) rows = rows.filter((row) => row.condition === Number(query.condition));
  if (query.isActive) rows = rows.filter((row) => row.isActive === Number(query.isActive));
  if (OBJECT_ID.test(query.siteId ?? "") && COMPANY_SIDE.includes(user.userType)) rows = rows.filter((row) => row.currentSiteIds.includes(query.siteId));
  rows = rows.filter((row) => contains(query.search, row.name, row.serialNumber));
  return rows.sort(newest("createdAt"));
}

function assetRow(db, row, full = false) {
  const category = ops(db).assetCategories.find((entry) => entry._id === row.category);
  const sites = row.currentSiteIds.map((id) => ref(db, id)).filter(Boolean);
  return {
    ...row,
    categoryName: category?.title ?? null,
    currentSupervisorName: ref(db, row.currentSupervisorId)?.name ?? null,
    currentGuardName: ref(db, row.currentGuardId)?.name ?? null,
    currentSiteNames: sites.map((entry) => entry.name),
    currentSiteName: sites.length ? sites.map((entry) => entry.name).join(", ") : null,
    addedByName: ref(db, row.addedBy)?.name ?? null,
    activeAssignment: row.status === 1 ? null : { batchId: `${row._id.slice(0, 20)}beef`, lineId: `${row._id.slice(0, 20)}cafe`, batchStatus: 2, level: row.level },
    history: full
      ? [...row.history].reverse().map((entry) => ({ ...entry, actorName: ref(db, entry.actorId)?.name ?? null, toSiteName: ref(db, entry.toSiteId)?.name ?? null, toSupervisorName: ref(db, entry.toSupervisorId)?.name ?? null, toGuardName: ref(db, entry.toGuardId)?.name ?? null, fromGuardName: ref(db, entry.fromGuardId)?.name ?? null, fromSupervisorName: ref(db, entry.fromSupervisorId)?.name ?? null, fromSiteName: ref(db, entry.fromSiteId)?.name ?? null }))
      : undefined,
  };
}

function findAsset(ctx, id) {
  const row = assetsFor({ ...ctx, query: {} }).find((entry) => entry._id === id);
  if (!row) fail(404, ctx.t("ops.not_found"));
  return row;
}

function checkAsset(ctx, id) {
  const { body } = ctx;
  const problems = {};
  const name = String(body.name ?? "").trim();
  if (name.length < 2 || name.length > 50 || !/^[\p{L}\p{N} ._-]+$/u.test(name)) problems.name = "Name must be 2 to 50 letters, digits, spaces, dots, dashes or underscores.";
  const serial = String(body.serialNumber ?? "").trim();
  if (serial.length < 2 || serial.length > 50 || !/^[\p{L}\p{N}._\-/]+$/u.test(serial)) problems.serialNumber = "Serial number must be 2 to 50 characters without spaces.";
  if (!ops(ctx.db).assetCategories.some((entry) => entry._id === body.category)) problems.category = "Choose a category.";
  if (![1, 2, 3, 4].includes(Number(body.condition))) problems.condition = "Choose the condition.";
  if (String(body.description ?? "").length > 255) problems.description = "Description is too long.";
  if (Object.keys(problems).length) fail(422, problems);
  if (assetsFor({ ...ctx, query: {} }).some((row) => row._id !== id && row.serialNumber.toLowerCase() === serial.toLowerCase())) fail(422, { serialNumber: "This serial number is already used." });
  return { name, serialNumber: serial, category: body.category, condition: Number(body.condition), description: String(body.description ?? "").trim(), photos: docs(body.photos) };
}

function categoriesFor(ctx) {
  const company = companyOf(ctx.user);
  let rows = ops(ctx.db).assetCategories.filter((row) => row.companyId === company && row.isDeleted === 0);
  if (ctx.query.isActive === "1" || ctx.query.isActive === "2") rows = rows.filter((row) => row.isActive === Number(ctx.query.isActive));
  // Like the backend, the category search is a pattern (the panel escapes it).
  return rows.filter((row) => matches(ctx.query.search, row.title));
}

function checkCategory(ctx, id) {
  const title = String(ctx.body.title ?? "").trim();
  if (title.length < 2 || title.length > 50 || !/^[\p{L}\p{N} .\-_]+$/u.test(title)) fail(422, { title: "Name must be 2 to 50 letters or digits." });
  if (categoriesFor({ ...ctx, query: {} }).some((row) => row._id !== id && row.title.toLowerCase() === title.toLowerCase())) fail(422, { title: ctx.t("ops.duplicate") });
  return title;
}

const assetRoutes = [
  {
    method: "GET",
    path: "/assets",
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, SITE_MANAGEMENT, GUARD],
    permissions: role("asset_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, assetsFor(ctx));
      return { message: "ops.list_found", data: data.map((row) => assetRow(ctx.db, row)), meta };
    },
  },
  {
    method: "POST",
    path: "/assets",
    auth: COMPANY_SIDE,
    permissions: role("asset_add"),
    handler(ctx) {
      const row = { _id: newId(), companyId: companyOf(ctx.user), ...checkAsset(ctx, null), status: 1, isActive: 1, currentSiteIds: [], currentSupervisorId: null, currentGuardId: null, level: null, addedBy: ctx.user._id, history: [{ action: "CREATED", actorId: ctx.user._id, notes: "", createdAt: nowIso() }], createdAt: nowIso(), isDeleted: 0 };
      ops(ctx.db).assets.push(row);
      return { message: "ops.added", data: assetRow(ctx.db, row) };
    },
  },
];

const assetDynamic = [
  {
    method: "GET",
    pattern: /^\/assets\/categories$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, SITE_MANAGEMENT, GUARD],
    permissions: role("asset_category_list", "asset_list", "asset_add"),
    anyPermission: true,
    handler(ctx) {
      const { data, meta } = paging(ctx.query, categoriesFor(ctx));
      return { message: "ops.list_found", data: data.map(({ _id, title, isActive }) => ({ _id, title, isActive })), meta };
    },
  },
  {
    method: "POST",
    pattern: /^\/assets\/categories$/,
    auth: COMPANY_SIDE,
    permissions: role("asset_category_add"),
    handler(ctx) {
      const row = { _id: newId(), companyId: companyOf(ctx.user), title: checkCategory(ctx, null), isActive: 1, isDeleted: 0 };
      ops(ctx.db).assetCategories.push(row);
      return { message: "ops.added", data: row };
    },
  },
  {
    method: "PUT",
    pattern: /^\/assets\/categories$/,
    auth: COMPANY_SIDE,
    permissions: role("asset_category_update"),
    handler(ctx) {
      const row = categoriesFor({ ...ctx, query: {} }).find((entry) => entry._id === ctx.body._id);
      if (!row) fail(404, ctx.t("ops.not_found"));
      row.title = checkCategory(ctx, row._id);
      return { message: "ops.saved", data: row };
    },
  },
  {
    method: "PATCH",
    pattern: /^\/assets\/categories\/status$/,
    auth: COMPANY_SIDE,
    permissions: role("asset_category_update"),
    handler(ctx) {
      const row = categoriesFor({ ...ctx, query: {} }).find((entry) => entry._id === ctx.query.categoryId);
      if (!row) fail(404, ctx.t("ops.not_found"));
      row.isActive = row.isActive === 1 ? 2 : 1;
      return { message: "ops.status_changed", data: row };
    },
  },
  {
    method: "POST",
    pattern: /^\/assets\/assignments$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("asset_assign"),
    handler(ctx) {
      const { body, db } = ctx;
      const level = Number(body.level);
      const person = allPeople(db).find((entry) => entry._id === body.toUserId && entry.isDeleted === 0);
      if (!person) fail(422, { toUserId: "Choose who gets it." });
      if (level === 1 && !OBJECT_ID.test(String(body.toSiteId ?? ""))) fail(422, { toSiteId: "Choose the site." });
      const ids = Array.isArray(body.assetIds) ? body.assetIds : [];
      if (!ids.length) fail(422, { assetIds: "Choose at least one asset." });
      const rows = ids.map((id) => findAsset(ctx, id));
      for (const row of rows) {
        if (body.reassign ? row.status === 1 : row.status !== 1 || row.isActive !== 1) fail(400, ctx.t("ops.wrong_state"));
        const siteId = level === 1 ? body.toSiteId : (person.siteManagementId ?? row.currentSiteIds[0] ?? null);
        Object.assign(row, { status: level === 1 ? 3 : 4, level, currentSiteIds: siteId ? [siteId] : [], currentSupervisorId: level === 1 ? person._id : null, currentGuardId: level === 2 ? person._id : null });
        row.history.push({ action: body.reassign ? "REASSIGN" : "ASSIGN", actorId: ctx.user._id, toSiteId: level === 1 ? body.toSiteId : null, toSupervisorId: level === 1 ? person._id : null, toGuardId: level === 2 ? person._id : null, notes: String(body.notes ?? ""), createdAt: nowIso() });
      }
      return { message: "ops.assigned" };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/assets/${ID}/return$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, GUARD],
    permissions: role("asset_assign"),
    handler(ctx) {
      const row = findAsset(ctx, ctx.params.id);
      if (row.status === 1) fail(400, "This asset is not at a site.");
      row.history.push({ action: "RETURN", actorId: ctx.user._id, fromGuardId: row.currentGuardId, fromSupervisorId: row.currentSupervisorId, fromSiteId: row.currentSiteIds[0] ?? null, notes: String(ctx.body.notes ?? ""), createdAt: nowIso() });
      Object.assign(row, { status: 1, level: null, currentSiteIds: [], currentSupervisorId: null, currentGuardId: null });
      return { message: "ops.saved" };
    },
  },
  {
    method: "GET",
    pattern: new RegExp(`^/assets/${ID}$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, SITE_MANAGEMENT, GUARD],
    permissions: role("asset_view"),
    handler: (ctx) => ({ message: "ops.details_found", data: assetRow(ctx.db, findAsset(ctx, ctx.params.id), true) }),
  },
  {
    method: "PUT",
    pattern: new RegExp(`^/assets/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: role("asset_update"),
    handler(ctx) {
      const row = findAsset(ctx, ctx.params.id);
      Object.assign(row, checkAsset(ctx, row._id));
      row.history.push({ action: "UPDATED", actorId: ctx.user._id, notes: "", createdAt: nowIso() });
      return { message: "ops.saved", data: assetRow(ctx.db, row) };
    },
  },
  {
    method: "PATCH",
    pattern: new RegExp(`^/assets/${ID}/status$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("asset_update"),
    handler(ctx) {
      const row = findAsset(ctx, ctx.params.id);
      if (row.status !== 1) fail(400, ctx.t("ops.wrong_state"));
      if (![1, 2].includes(Number(ctx.body.isActive))) fail(422, { isActive: "Choose on or off." });
      row.isActive = Number(ctx.body.isActive);
      row.history.push({ action: row.isActive === 1 ? "ACTIVATED" : "DEACTIVATED", actorId: ctx.user._id, notes: "", createdAt: nowIso() });
      return { message: "ops.status_changed", data: assetRow(ctx.db, row) };
    },
  },
  {
    method: "DELETE",
    pattern: new RegExp(`^/assets/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: role("asset_delete"),
    handler(ctx) {
      const row = findAsset(ctx, ctx.params.id);
      if (row.status !== 1) fail(400, ctx.t("ops.wrong_state"));
      row.isDeleted = 1;
      return { message: "ops.deleted" };
    },
  },
];

const routes = [
  ...incidentRoutes,
  ...roleRoutes,
  ...visitorRoutes,
  ...taskRoutes,
  ...complaintRoutes,
  ...noteRoutes,
  ...deliveryRoutes,
  ...assetRoutes,
  { prefix: "/incident-report/export-incident-reports", handler: dynamic(incidentDynamic) },
  { prefix: "/visitor/visitor-details/", handler: dynamic(visitorDynamic) },
  { prefix: "/visitor/scan-history/", handler: dynamic(visitorDynamic) },
  { prefix: "/visitor/delete-visitor/", handler: dynamic(visitorDynamic) },
  { prefix: "/visitor/export", handler: dynamic(visitorDynamic) },
  { prefix: "/task/export-", handler: dynamic(taskDynamic) },
  { prefix: "/complain/export-complain", handler: dynamic(complaintDynamic) },
  { prefix: "/assets/", handler: dynamic(assetDynamic) },
];

export default routes;
