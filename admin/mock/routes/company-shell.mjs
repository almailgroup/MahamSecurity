/**
 * The Company and Site panels on the practice server (batch C1): their dashboards (the company
 * part of GET /dashboard/get-dashboard and /today-attendance-summary, delegated from
 * dashboard.mjs), the lists behind "See all", and practice controls for tests:
 *
 *   POST /__mock-company/sos           { companyId? }           a new SOS arrives live
 *   POST /__mock-company/force-logout  { userId, reason }       the server signs the person out
 *   POST /__mock-company/role-updated  { roleId, permissions }  a company role changes
 */
import { randomBytes } from "node:crypto";

import { findPerson, UserType } from "../lib/helpers.mjs";

import { companyDb, paging } from "./companies.mjs";

const COMPANY_SIDE = [UserType.COMPANY, UserType.COMPANY_ROLE];

const shell = (db) => db.companyShell ?? { summaries: {}, siteSummaries: {}, siteTotals: {}, availability: {}, withoutSupervisor: {}, withoutGuard: {} };

/** The company a company owner, staff member or site account belongs to. */
const companyOf = (user) => (user.userType === UserType.COMPANY ? user._id : user.companyId);

/** True for the accounts whose dashboard answers are company answers. */
export const isCompanySide = (user) => [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(user?.userType);

/** GET /dashboard/get-dashboard for a company owner, staff member or site management. */
export function companyDashboard(ctx) {
  const db = companyDb(ctx.db);
  const companyId = companyOf(ctx.user);
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const isToday = (row) => Date.parse(row.createdAt) >= startOfToday;
  const live = (row) => row.isDeleted === 0 && row.companyId === companyId;
  if (ctx.user.userType === UserType.SITE_MANAGEMENT) {
    const guards = db.guards.filter((guard) => live(guard) && guard.siteDetails?._id === ctx.user._id);
    const extra = shell(db).siteTotals[ctx.user._id] ?? {};
    return {
      message: "dashboard.Data_fetched_successfully",
      data: {
        guard: { totalGuards: guards.length, todayGuards: guards.filter(isToday).length, activeGuards: guards.filter((guard) => guard.isActive === 1).length },
        visitor: extra.visitor ?? { totalVisitors: 0, todayVisitors: 0 },
        task: extra.task ?? { totalTasks: 0, todayTasks: 0 },
      },
    };
  }
  const sites = db.sites.filter(live);
  const supervisors = [...db.siteSupervisors, ...(shell(db).siteSupervisors ?? [])].filter(live);
  const guards = db.guards.filter(live);
  return {
    message: "dashboard.Data_fetched_successfully",
    data: {
      sites: {
        totalSites: sites.length,
        todaySites: sites.filter(isToday).length,
        totalSiteManagement: sites.length,
        todaySiteManagement: sites.filter(isToday).length,
        totalSiteSupervisors: supervisors.length,
        todaySiteSupervisors: supervisors.filter(isToday).length,
      },
      guard: { totalGuards: guards.length, todayGuards: guards.filter(isToday).length, activeGuards: guards.filter((guard) => guard.isActive === 1).length },
    },
  };
}

/** GET /dashboard/today-attendance-summary for a company owner, staff member or site management. */
export function companySummary(ctx) {
  const data = shell(ctx.db);
  const summary =
    ctx.user.userType === UserType.SITE_MANAGEMENT ? data.siteSummaries[ctx.user._id] : data.summaries[companyOf(ctx.user)];
  return { message: "dashboard.Data_fetched_successfully", data: { ...(summary ?? {}) } };
}

/** The people who see a company's SOS alerts: the owner, staff whose role has `sos_list`, its sites. */
function sosReceivers(db, companyId) {
  const roles = new Map(db.roles.map((role) => [role._id, role]));
  return [
    ...db.users.filter(
      (user) =>
        user.isDeleted === 0 &&
        ((user.userType === UserType.COMPANY && user._id === companyId) ||
          (user.userType === UserType.COMPANY_ROLE && user.companyId === companyId && roles.get(user.roleId)?.permissions.includes("sos_list"))),
    ),
    ...(db.sites ?? []).filter((site) => site.isDeleted === 0 && site.companyId === companyId),
  ].map((user) => user._id);
}

async function readJson(req, readRaw) {
  const raw = (await readRaw(req)).toString("utf8");
  return raw.trim() ? JSON.parse(raw) : {};
}

const routes = [
  {
    // JwtAuth([COMPANY, COMPANY_ROLE]) + `employee_availability_list` for staff.
    method: "GET",
    path: "/scheduling/employee-availability",
    auth: COMPANY_SIDE,
    permissions: { [UserType.COMPANY_ROLE]: ["employee_availability_list"] },
    handler(ctx) {
      let rows = shell(companyDb(ctx.db)).availability[companyOf(ctx.user)] ?? [];
      const daysLeft = String(ctx.query.daysLeft ?? "");
      if (daysLeft === "free") rows = rows.filter((row) => row.status === "free");
      else if (/^\d+$/.test(daysLeft)) rows = rows.filter((row) => row.status !== "free" && row.daysLeft <= Number(daysLeft));
      return { message: "scheduling.availability_fetched", ...paging(ctx.query, rows) };
    },
  },
  {
    method: "GET",
    path: "/dashboard/unassigned-site-managements",
    auth: [...COMPANY_SIDE, UserType.SITE_MANAGEMENT],
    handler(ctx) {
      const rows = shell(ctx.db).withoutSupervisor[companyOf(ctx.user)] ?? [];
      return { message: "dashboard.Data_fetched_successfully", ...paging(ctx.query, rows) };
    },
  },
  {
    method: "GET",
    path: "/dashboard/sites-without-assigned-guard",
    auth: [...COMPANY_SIDE, UserType.SITE_MANAGEMENT],
    handler(ctx) {
      const rows = shell(ctx.db).withoutGuard[companyOf(ctx.user)] ?? [];
      return { message: "dashboard.Data_fetched_successfully", ...paging(ctx.query, rows) };
    },
  },
  {
    prefix: "/__mock-company/",
    async handler({ req, res, url, method, state, sendJson, readRaw }) {
      if (method !== "POST") return sendJson(res, 405, { error: "POST only" });
      const body = await readJson(req, readRaw);
      const db = state.db;
      const live = state.realtime;
      if (url.pathname === "/__mock-company/sos") {
        const companyId = String(body.companyId ?? Object.keys(shell(db).summaries)[0] ?? "");
        const guard = (db.guards ?? []).find((row) => row.companyId === companyId && row.isDeleted === 0);
        const createdAt = new Date().toISOString();
        const sos = {
          _id: randomBytes(12).toString("hex"),
          userId: guard?._id ?? null,
          companyId,
          message: body.message ?? "Someone is trying to force the car park gate. Please send help.",
          alertTime: createdAt,
          createdAt,
          isDeleted: 0,
          sender: { _id: guard?._id ?? null, name: guard?.name ?? "", userType: UserType.GUARD },
          siteDetails: guard?.siteDetails ?? null,
          responses: [],
        };
        for (const id of sosReceivers(db, companyId)) live?.toUser(id, "sosAlert", { type: "new", data: sos });
        return sendJson(res, 200, { ok: true, sosId: sos._id });
      }
      if (url.pathname === "/__mock-company/force-logout") {
        const person = findPerson(db, String(body.userId ?? ""));
        if (!person) return sendJson(res, 404, { error: "No such person" });
        state.sessions.delete(person._id);
        live?.toUser(person._id, "forceLogout", { reason: String(body.reason ?? "Your account has been deactivated") });
        return sendJson(res, 200, { ok: true });
      }
      if (url.pathname === "/__mock-company/role-updated") {
        const role = db.roles.find((entry) => entry._id === body.roleId);
        if (!role) return sendJson(res, 404, { error: "No such role" });
        if (Array.isArray(body.permissions)) role.permissions = body.permissions.map(String);
        for (const user of db.users) if (user.roleId === role._id && user.isDeleted === 0) live?.toUser(user._id, "roleUpdated", { roleId: role._id });
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 404, { error: "Not found" });
    },
  },
];

export default routes;
