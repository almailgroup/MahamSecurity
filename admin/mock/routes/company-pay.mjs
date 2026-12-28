/**
 * Leave, leave policies, payroll, payslips and penalties at a company on the practice server (batch
 * C4). Auth types and role permissions follow backend/src/routes/... (leave, companyLeavePolicy,
 * payroll, penalty, penaltyOption, task), and the answers the controllers give.
 *
 * Paths with an id inside, the file downloads, and three paths other batches also serve are handled
 * by a small dispatcher (`dynamic`), which signs in and opens the request like the main router does.
 * Prefix routes are matched before exact ones, so:
 * - GET /company-leave-policy/company-get-leave-policies answers both batch C2's pickers (usableFor,
 *   unchanged) and this batch's list and details;
 * - GET /penalty-options/active answers batch C3's options first, then this batch's;
 * - GET /gaurd/:id/leave-balances is answered here for the seeded people only (with the leave type
 *   ids the leave form needs, and the same numbers as batch C2's); people added while the server
 *   runs fall through to batch C2's route.
 */
import { randomBytes } from "node:crypto";

import seed, { DEFAULT_POLICY, GUARDS, leaveTypeId, SUPERVISORS } from "../data/company-pay.mjs";
import { open, seal } from "../lib/envelope.mjs";
import { allPeople, fail, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import { companyDb, paging, pattern } from "./companies.mjs";

const { COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Kuwait has no daylight saving: the practice company's day is UTC+3. */
const ZONE = 3 * HOUR;

const role = (...names) => ({ [COMPANY_ROLE]: names });
const newId = () => `67d${randomBytes(11).toString("hex").slice(0, 21)}`;
const nowIso = () => new Date().toISOString();
const round2 = (value) => Math.round(Number(value) * 100) / 100;

/* Helpers -------------------------------------------------------------------------------------- */

function pay(db) {
  companyDb(db);
  db.companyPay ??= { leaves: [], payrollSettings: [], salaries: [], openTasks: [], penalties: [], penaltyOptions: [], taskPenalties: [], stale: {} };
  db.companyPeople ??= { leavePolicies: [], leaveTaken: {} };
  db.companyTime ??= { penaltyOptions: [] };
  const data = db.companyPay;
  if (!data.ready) {
    // Bank holder names are the people's own names.
    for (const setting of data.payrollSettings) {
      if (setting.bankDetails?.accountNumber && !setting.bankDetails.accountHolderName) setting.bankDetails.accountHolderName = nameOf(db, setting.assigneeId);
    }
    // Leave is filed at the person's own site.
    for (const row of data.leaves) row.siteId ??= siteOf(personOf(db, row.assigneeId));
    for (const row of data.penalties) row.siteManagementId ??= siteOf(personOf(db, row.guardId));
    data.ready = true;
  }
  return data;
}

const companyOf = (user) => (user.userType === COMPANY ? user._id : user.companyId);
const ownSite = (user) => (user.userType === SITE_MANAGEMENT ? user._id : null);

/** The company day (YYYY-MM-DD) of an instant. */
const ymd = (value) => (value ? new Date(Date.parse(value) + ZONE).toISOString().slice(0, 10) : "");
const today = () => ymd(nowIso());
const midnight = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - ZONE).toISOString();
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const addMonths = (day, n) => {
  const [y, m, d] = day.split("-").map(Number);
  const index = y * 12 + (m - 1) + n;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
};
const firstOfLastMonth = () => `${addMonths(today(), -1).slice(0, 7)}-01`;
const monthKey = (month, year) => `${year}-${String(month).padStart(2, "0")}`;
const monthOfDay = (day) => ({ month: Number(day.slice(5, 7)), year: Number(day.slice(0, 4)) });

const people = (db) => allPeople(db).filter((entry) => entry.isDeleted === 0 && (entry.userType === GUARD || entry.userType === SITE_SUPERVISOR));
const personOf = (db, id) => allPeople(db).find((entry) => entry._id === id) ?? null;
const nameOf = (db, id) => personOf(db, id)?.name ?? "";
const ref = (db, id) => (id ? { _id: id, name: nameOf(db, id) } : null);
const siteName = (db, id) => (db.sites ?? []).find((entry) => entry._id === id)?.name ?? "";

function companyPeople(ctx, userType) {
  const company = companyOf(ctx.user);
  return people(ctx.db).filter((entry) => entry.companyId === company && (!userType || entry.userType === userType));
}

function findCompanyPerson(ctx, id) {
  const person = personOf(ctx.db, String(id ?? ""));
  if (!person || person.isDeleted !== 0 || person.companyId !== companyOf(ctx.user) || ![GUARD, SITE_SUPERVISOR].includes(person.userType)) fail(404, ctx.t("pay.person_not_found"));
  return person;
}

const searchOf = (query) => {
  const value = String(query.search ?? "").trim();
  return value ? pattern(value) : null;
};

const typeFilter = (query) => {
  const value = Number(query.assigneeUserType);
  return value === SITE_SUPERVISOR ? SITE_SUPERVISOR : value === GUARD ? GUARD : null;
};

/** The person's site: an employee's site, a supervisor's first site. */
function siteOf(person) {
  if (!person) return null;
  return person.siteDetails?._id ?? person.guard?.siteManagementId ?? person.supervisor?.siteManagementIds?.[0] ?? null;
}

function hasPermission(ctx, ...names) {
  if (ctx.user.userType !== COMPANY_ROLE) return true;
  const found = ctx.db.roles.find((entry) => entry._id === ctx.user.roleId);
  return Boolean(found) && names.every((name) => found.permissions.includes(name));
}

const csv = (values) => values.map((value) => JSON.stringify(String(value ?? ""))).join(",");

function pdfBytes(text) {
  const safe = String(text).replace(/[^\x20-\x7e]/g, "?").replace(/[()\\]/g, "");
  const stream = `BT /F1 10 Tf 40 800 Td (${safe.slice(0, 1500)}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

/** Excel answers come as CSV here (the browser saves either). */
function file(name, format, lines) {
  if (![1, 2].includes(format)) fail(422, { exportType: "Export type is required." });
  return { file: { name: `${name}.${format === 2 ? "pdf" : "csv"}`, format, body: format === 2 ? pdfBytes(lines.slice(0, 30).join(" | ")) : Buffer.from(`\ufeff${lines.join("\r\n")}`, "utf8") } };
}

/* Leave policies -------------------------------------------------------------------------------- */

const policies = (db) => pay(db) && db.companyPeople.leavePolicies;
const typesOf = (policy) =>
  (policy?.leaveTypes ?? []).map((type) => ({
    _id: type._id ?? leaveTypeId(policy._id, type.leaveCode),
    leaveCode: type.leaveCode,
    leaveName: type.leaveName,
    numberOfDaysPerYear: type.numberOfDaysPerYear ?? type.days,
    leaveType: type.leaveType ?? 1,
    eligibleAfterDays: type.eligibleAfterDays ?? 0,
    carryForwardDays: type.carryForwardDays ?? 0,
    medicalDocumentRequired: Boolean(type.medicalDocumentRequired),
    advanceNoticeRequired: Boolean(type.advanceNoticeRequired),
    advanceNoticeDays: type.advanceNoticeDays ?? [],
    status: type.status ?? 1,
  }));

/**
 * The person's leave policy. People without one (the first practice people) have no leave types, as
 * on the server and in batch C2's pages; `forDisplay` names their seeded leave after the default one.
 */
function policyOf(db, person, { forDisplay = false } = {}) {
  const fallback = forDisplay ? (person?.userType === SITE_SUPERVISOR ? DEFAULT_POLICY.supervisor : DEFAULT_POLICY.guard) : null;
  const id = person?.guard?.leavePolicyId ?? person?.supervisor?.leavePolicyId ?? fallback;
  return policies(db).find((entry) => entry._id === id) ?? null;
}

const policyRow = (policy) => {
  const types = typesOf(policy);
  return {
    _id: policy._id,
    policyName: policy.policyName,
    usableFor: policy.usableFor,
    applicableFor: policy.applicableFor ?? policy.usableFor ?? 1,
    leaveYearType: policy.leaveYearType ?? 1,
    totalLeaves: types.reduce((sum, type) => sum + Number(type.numberOfDaysPerYear ?? 0), 0),
    totalDaysPerYear: types.reduce((sum, type) => sum + Number(type.numberOfDaysPerYear ?? 0), 0),
    isActive: policy.isActive,
    createdAt: policy.createdAt ?? "2023-01-01T06:00:00.000Z",
  };
};

/** The same numbers as batch C2's GET /gaurd/:id/leave-balances, with the leave type ids. */
function balancesOf(db, person) {
  const policy = policyOf(db, person);
  if (!policy) return { assignment: null, leaveBalances: [] };
  const taken = db.companyPeople.leaveTaken?.[person._id] ?? {};
  const overrides = person.leaveOverrides ?? {};
  return {
    assignment: { policyName: policy.policyName, effectiveFrom: person.guard?.joinDate ?? person.supervisor?.joinDate ?? null },
    leaveBalances: typesOf(policy).map((type) => {
      const allocatedDays = overrides[type.leaveCode] ?? type.numberOfDaysPerYear;
      const takenDays = Math.min(taken[type.leaveCode] ?? 0, allocatedDays);
      return {
        companyLeaveTypeId: type._id,
        leaveCode: type.leaveCode,
        leaveName: type.leaveName,
        allocatedDays,
        takenDays,
        remainingDays: allocatedDays - takenDays,
        medicalDocumentRequired: type.medicalDocumentRequired,
        advanceNoticeRequired: type.advanceNoticeRequired,
      };
    }),
  };
}

/* Leave ----------------------------------------------------------------------------------------- */

const leavesOf = (db) => pay(db).leaves.filter((row) => row.isDeleted === 0);
const leaveDays = (row) => row.leaveDate.map((entry) => ymd(entry.date)).sort();
const totalDays = (row) => row.leaveDate.reduce((sum, entry) => sum + (Number(entry.durationType) === 3 ? 1 : 0.5), 0);

/** Site supervisors' leave skips the site (company only), as the server shows it. */
const shownSiteStatus = (row) => (row.assigneeUserType === SITE_SUPERVISOR && row.siteStatus === 1 ? 2 : row.siteStatus);

/** Approved leave counts as taken in the balance (batch C2's numbers); cancelling gives it back. */
function countTaken(db, row, sign) {
  const taken = (db.companyPeople.leaveTaken ??= {});
  const own = (taken[row.assigneeId] ??= {});
  own[row.leaveCode] = Math.max(0, (own[row.leaveCode] ?? 0) + sign * totalDays(row));
}

function salaryReleasedFor(db, personId, days) {
  return days.some((day) => {
    const { month, year } = monthOfDay(day);
    return pay(db).salaries.some((entry) => entry.guardId === personId && entry.month === month && entry.year === year && entry.isSalaryGiven);
  });
}

function leaveRow(db, row) {
  const person = personOf(db, row.assigneeId);
  const policy = policyOf(db, person, { forDisplay: true });
  const type = typesOf(policy).find((entry) => entry.leaveCode === row.leaveCode);
  const days = leaveDays(row);
  return {
    _id: row._id,
    userId: person ? { _id: person._id, name: person.name, email: person.email, userType: person.userType, isActive: person.isActive, isDeleted: person.isDeleted } : null,
    assigneeUserType: row.assigneeUserType,
    companyLeaveTypeId: type?._id ?? leaveTypeId(policy?._id ?? DEFAULT_POLICY.guard, row.leaveCode),
    leaveName: type?.leaveName ?? row.leaveCode,
    leaveCode: row.leaveCode,
    leaveDate: row.leaveDate,
    totalDays: totalDays(row),
    reason: row.reason,
    siteStatus: shownSiteStatus(row),
    companyStatus: row.companyStatus,
    isCancelled: row.isCancelled,
    isPolicyChanged: row.isPolicyChanged,
    isSalaryReleased: salaryReleasedFor(db, row.assigneeId, days),
    siteId: row.siteId ? { _id: row.siteId, name: siteName(db, row.siteId) } : null,
    siteName: row.siteId ? siteName(db, row.siteId) : "",
    appliedBy: ref(db, row.appliedById),
    siteActionBy: ref(db, row.siteActionById),
    siteActionAt: row.siteActionAt,
    siteRejectionReason: row.siteRejectionReason,
    companyActionBy: ref(db, row.companyActionById),
    companyActionAt: row.companyActionAt,
    companyRejectionReason: row.companyRejectionReason,
    cancelledBy: ref(db, row.cancelledById),
    cancelledAt: row.cancelledAt,
    documents: row.documents ?? [],
    editHistory: (row.editHistory ?? []).map((entry) => ({ ...entry, actionBy: ref(db, entry.actionById) })),
    createdAt: row.createdAt,
  };
}

const statusMatch = (value, status, cancelled) => (value === 99 ? cancelled : !cancelled && status === value);

function leaveList(ctx, { site }) {
  const { query, db } = ctx;
  const company = companyOf(ctx.user);
  const type = typeFilter(query);
  const search = searchOf(query);
  const companyStatus = query.companyStatus ? Number(query.companyStatus) : null;
  const siteStatus = query.siteStatus ? Number(query.siteStatus) : null;
  const from = YMD.test(String(query.startDate ?? "")) ? query.startDate : "";
  const to = YMD.test(String(query.endDate ?? "")) ? query.endDate : "";
  const siteId = site ?? (OBJECT_ID.test(String(query.siteId ?? "")) ? query.siteId : null);
  return leavesOf(db)
    .filter((row) => row.companyId === company)
    .filter((row) => !type || row.assigneeUserType === type)
    .filter((row) => !siteId || row.siteId === siteId)
    .filter((row) => {
      const shown = shownSiteStatus(row);
      if (site) return siteStatus === null || statusMatch(siteStatus, shown, row.isCancelled);
      // The company sees what the site looked at, and cancelled rows.
      if (siteStatus !== null) return siteStatus !== 1 && statusMatch(siteStatus, shown, row.isCancelled);
      return row.isCancelled || [2, 3, 4].includes(shown);
    })
    .filter((row) => companyStatus === null || statusMatch(companyStatus, row.companyStatus, row.isCancelled))
    .filter((row) => {
      if (!from && !to) return true;
      return leaveDays(row).some((day) => (!from || day >= from) && (!to || day <= to));
    })
    .filter((row) => {
      if (!search) return true;
      const person = personOf(db, row.assigneeId);
      return search.test(person?.name ?? "") || search.test(person?.email ?? "");
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id)));
}

function findLeave(ctx, id) {
  const row = leavesOf(ctx.db).find((entry) => entry._id === id && entry.companyId === companyOf(ctx.user));
  if (!row) fail(404, ctx.t("pay.leave_not_found"));
  const site = ownSite(ctx.user);
  if (site && row.siteId !== site) fail(404, ctx.t("pay.leave_not_found"));
  return row;
}

function decideLeave(ctx, row, status, reason) {
  const person = personOf(ctx.db, row.assigneeId);
  if (!person || person.isDeleted !== 0 || person.isActive !== 1) return ctx.t("pay.employee_inactive");
  if (row.isCancelled || row.companyStatus !== 1 || ![2, 3, 4].includes(shownSiteStatus(row))) {
    if (row.companyStatus === 2) return ctx.t("pay.leave_already_approved");
    if (row.companyStatus === 3) return ctx.t("pay.leave_already_rejected");
    return ctx.t("pay.leave_not_actionable");
  }
  if (status === 3 && String(reason ?? "").trim().length < 2) fail(400, ctx.t("pay.reason_required"));
  row.companyStatus = status;
  if (status === 2) countTaken(ctx.db, row, 1);
  row.companyActionById = ctx.user._id;
  row.companyActionAt = nowIso();
  row.companyRejectionReason = status === 3 ? String(reason).trim().slice(0, 500) : "";
  for (const day of leaveDays(row)) pay(ctx.db).stale[monthKey(monthOfDay(day).month, monthOfDay(day).year)] = true;
  return ctx.t(status === 2 ? "pay.leave_approved" : "pay.leave_rejected");
}

const leaveExactRoutes = [
  {
    method: "GET",
    path: "/leave/leave-list",
    auth: COMPANY_SIDE,
    permissions: role("leave_list", "payroll_release"),
    anyPermission: true,
    handler(ctx) {
      const { data, meta } = paging(ctx.query, leaveList(ctx, { site: null }));
      return { message: "pay.leave_list", data: data.map((row) => leaveRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/leave/get-site-leave-list",
    auth: [SITE_MANAGEMENT],
    handler(ctx) {
      const { data, meta } = paging(ctx.query, leaveList(ctx, { site: ctx.user._id }));
      return { message: "pay.leave_list", data: data.map((row) => leaveRow(ctx.db, row)), meta };
    },
  },
  {
    method: "POST",
    path: "/leave/update-leave-status",
    auth: COMPANY_SIDE,
    permissions: role("leave_list", "leave_status_update"),
    handler(ctx) {
      const { leaveId, status, rejectionReason } = ctx.body;
      if (!OBJECT_ID.test(String(leaveId ?? ""))) fail(422, { leaveId: "Leave id is required." });
      if (![2, 3].includes(Number(status))) fail(422, { status: "Status must be 2 or 3." });
      const row = findLeave(ctx, leaveId);
      const message = decideLeave(ctx, row, Number(status), rejectionReason);
      if (message !== ctx.t(Number(status) === 2 ? "pay.leave_approved" : "pay.leave_rejected")) fail(400, message);
      return { message: Number(status) === 2 ? "pay.leave_approved" : "pay.leave_rejected" };
    },
  },
  {
    method: "POST",
    path: "/leave/bulk-update-leave-status",
    auth: COMPANY_SIDE,
    permissions: role("leave_list", "leave_status_update"),
    handler(ctx) {
      const list = Array.isArray(ctx.body.leaves) ? ctx.body.leaves : [];
      if (list.length === 0) fail(422, { leaves: "Choose at least one leave." });
      const data = list.map((entry) => {
        const status = Number(entry?.status);
        const row = leavesOf(ctx.db).find((leave) => leave._id === entry?.leaveId && leave.companyId === companyOf(ctx.user));
        if (!row) return { leaveId: entry?.leaveId, message: ctx.t("pay.leave_not_found") };
        if (![2, 3].includes(status)) return { leaveId: row._id, message: ctx.t("pay.leave_not_actionable") };
        if (status === 3 && String(entry.rejectionReason ?? "").trim().length < 2) return { leaveId: row._id, message: ctx.t("pay.reason_required") };
        return { leaveId: row._id, message: decideLeave(ctx, row, status, entry.rejectionReason) };
      });
      return { message: "pay.leave_updated", data };
    },
  },
  {
    method: "POST",
    path: "/leave/apply-leave",
    auth: [...COMPANY_SIDE, GUARD, SITE_SUPERVISOR],
    handler(ctx) {
      const body = ctx.body;
      const editing = OBJECT_ID.test(String(body._id ?? ""));
      // The controller checks the role (leaveController.ts), not the route.
      if (!hasPermission(ctx, "leave_list", editing ? "leave_update" : "leave_add")) fail(406, ctx.t("permission.module_access_denied"));
      const person = findCompanyPerson(ctx, body.assigneeId);
      if (person.isActive !== 1) fail(400, ctx.t("pay.employee_inactive"));
      const policy = policyOf(ctx.db, person);
      const type = typesOf(policy).find((entry) => entry._id === String(body.companyLeaveTypeId ?? ""));
      if (!policy || !type) fail(400, ctx.t("pay.leave_type_not_found"));
      const found = { policy, type };
      const dates = Array.isArray(body.leaveDate) ? body.leaveDate : [];
      if (dates.length === 0 || dates.length > 92 || dates.some((entry) => !YMD.test(String(entry?.date ?? "")) || ![1, 2, 3].includes(Number(entry?.durationType)))) {
        fail(422, { leaveDate: "Leave dates are required." });
      }
      const reason = String(body.reason ?? "").trim();
      if (reason.length < 2 || reason.length > 300) fail(422, { reason: "Reason must be 2 to 300 characters." });
      const days = dates.map((entry) => entry.date).sort();
      const earliest = addMonths(today(), -1);
      const latest = addMonths(today(), 3);
      if (!editing && (days[0] < earliest || days.at(-1) > latest)) fail(400, ctx.t("pay.leave_window"));
      const existing = editing ? findLeave(ctx, body._id) : null;
      if (existing && (existing.isCancelled || existing.isPolicyChanged || existing.companyStatus === 3 || salaryReleasedFor(ctx.db, existing.assigneeId, leaveDays(existing)))) {
        fail(400, ctx.t("pay.leave_cannot_edit"));
      }
      const overlap = leavesOf(ctx.db).some(
        (row) => row._id !== existing?._id && row.assigneeId === person._id && !row.isCancelled && row.companyStatus !== 3 && leaveDays(row).some((day) => days.includes(day)),
      );
      if (overlap) fail(400, ctx.t("pay.leave_overlap"));
      const leaveDate = dates.map((entry) => ({ date: midnight(entry.date), durationType: Number(entry.durationType) }));
      if (existing) {
        const before = { leaveDate: existing.leaveDate, reason: existing.reason, totalDays: totalDays(existing), leaveName: found.type.leaveName };
        if (existing.companyStatus === 2) countTaken(ctx.db, existing, -1);
        Object.assign(existing, { leaveCode: found.type.leaveCode, leaveDate, reason });
        if (existing.companyStatus === 2) countTaken(ctx.db, existing, 1);
        existing.editHistory = [...(existing.editHistory ?? []), { actionById: ctx.user._id, action: "edit", createdAt: nowIso(), before, after: { leaveDate, reason, totalDays: totalDays(existing), leaveName: found.type.leaveName } }];
        return { message: "pay.leave_updated", data: leaveRow(ctx.db, existing) };
      }
      const row = {
        _id: newId(),
        companyId: companyOf(ctx.user),
        assigneeId: person._id,
        assigneeUserType: person.userType,
        siteId: siteOf(person),
        leaveCode: found.type.leaveCode,
        leaveDate,
        reason,
        // The company files leave approved at once.
        siteStatus: 2,
        companyStatus: 2,
        isCancelled: false,
        isPolicyChanged: false,
        appliedById: ctx.user._id,
        siteActionById: null,
        siteActionAt: null,
        siteRejectionReason: "",
        companyActionById: ctx.user._id,
        companyActionAt: nowIso(),
        companyRejectionReason: "",
        cancelledAt: null,
        cancelledById: null,
        documents: [],
        editHistory: [],
        isDeleted: 0,
        createdAt: nowIso(),
      };
      pay(ctx.db).leaves.push(row);
      countTaken(ctx.db, row, 1);
      return { message: "pay.leave_applied", data: leaveRow(ctx.db, row) };
    },
  },
];

const leaveDynamicRoutes = [
  {
    method: "GET",
    pattern: /^\/leave\/export$/,
    auth: COMPANY_SIDE,
    permissions: role("leave_list", "payroll_release"),
    anyPermission: true,
    handler(ctx) {
      const rows = leaveList(ctx, { site: null }).map((row) => leaveRow(ctx.db, row));
      return file("leave", Number(ctx.query.exportType), [
        "Name,Email,Leave type,From,To,Days,Site review,Company decision",
        ...rows.map((row) => csv([row.userId?.name, row.userId?.email, row.leaveName, ymd(row.leaveDate[0]?.date), ymd(row.leaveDate.at(-1)?.date), row.totalDays, row.siteStatus, row.isCancelled ? "cancelled" : row.companyStatus])),
      ]);
    },
  },
  {
    method: "GET",
    pattern: /^\/leave\/leave-details\/(?<id>[a-f0-9]{24})$/,
    auth: [COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("leave_view"),
    handler(ctx) {
      return { message: "pay.leave_found", data: leaveRow(ctx.db, findLeave(ctx, ctx.params.id)) };
    },
  },
  {
    method: "PUT",
    pattern: /^\/leave\/(?<id>[a-f0-9]{24})\/cancel$/,
    auth: COMPANY_SIDE,
    permissions: role("leave_list", "leave_update"),
    handler(ctx) {
      const row = findLeave(ctx, ctx.params.id);
      const days = leaveDays(row);
      if (row.isCancelled || row.isPolicyChanged || row.companyStatus !== 2 || days.some((day) => day < firstOfLastMonth())) fail(400, ctx.t("pay.leave_cannot_cancel"));
      row.isCancelled = true;
      countTaken(ctx.db, row, -1);
      row.cancelledAt = nowIso();
      row.cancelledById = ctx.user._id;
      return { message: "pay.leave_cancelled" };
    },
  },
];

/** GET /gaurd/:id/leave-balances for one seeded person (see the top of this file). */
const balanceRoute = (id) => ({
  method: "GET",
  pattern: new RegExp(`^/gaurd/${id}/leave-balances$`),
  auth: [COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR],
  permissions: role("employee_list", "leave_list"),
  handler(ctx) {
    const person = personOf(ctx.db, id);
    const company = ctx.user.userType === SITE_MANAGEMENT ? ctx.user.companyId : companyOf(ctx.user);
    if (!person || person.isDeleted !== 0 || (person.companyId !== company && person._id !== ctx.user._id)) fail(404, ctx.t("pay.person_not_found"));
    return { message: "pay.balances_found", data: balancesOf(ctx.db, person) };
  },
});

/* Leave policies: list, details and add ------------------------------------------------------- */

const policyListRoute = {
  method: "GET",
  pattern: /^\/company-leave-policy\/company-get-leave-policies$/,
  auth: COMPANY_SIDE,
  permissions: role("leave_policy_list"),
  handler(ctx) {
    const { query } = ctx;
    const company = companyOf(ctx.user);
    const own = policies(ctx.db).filter((entry) => entry.companyId === company && entry.isDeleted === 0);
    const policyId = String(query.policyId ?? query.id ?? "").trim();
    if (policyId) {
      if (!OBJECT_ID.test(policyId)) fail(400, ctx.t("pay.policy_not_found"));
      const found = own.find((entry) => entry._id === policyId);
      if (!found) fail(404, ctx.t("pay.policy_not_found"));
      const row = policyRow(found);
      return {
        message: "pay.policy_found",
        data: {
          policy: { ...row, financialYearStart: found.financialYearStart ?? null },
          leaveTypes: typesOf(found),
          policyName: row.policyName,
          leaveYearType: row.leaveYearType,
          applicableFor: row.applicableFor,
          createdAt: row.createdAt,
          financialYearStart: found.financialYearStart ?? null,
          financialYearEnd: found.financialYearStart ? addDays(addMonths(found.financialYearStart, 12), -1) : null,
        },
      };
    }
    // Batch C2's pickers: active policies of one kind, in their own order.
    if (query.usableFor && !query.applicableFor && !query.search && !query.leaveYearType) {
      const rows = own.filter((entry) => entry.isActive === 1 && entry.usableFor === Number(query.usableFor));
      const { data, meta } = paging(query, rows);
      return { data: data.map(({ _id, policyName, usableFor }) => ({ _id, policyName, usableFor })), meta };
    }
    const search = searchOf(query);
    const yearType = Number(query.leaveYearType) || null;
    const applicable = Number(query.applicableFor) || null;
    const rows = own
      .map(policyRow)
      .filter((row) => !search || search.test(row.policyName))
      .filter((row) => !yearType || row.leaveYearType === yearType)
      .filter((row) => !applicable || row.applicableFor === applicable)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const { data, meta } = paging(query, rows);
    return { message: "pay.policy_list", data, meta };
  },
};

const POLICY_NAME = /^[\p{L}\p{M}0-9]+( [\p{L}\p{M}0-9]+)*$/u;

const policyExactRoutes = [
  {
    method: "POST",
    path: "/company-leave-policy/company-add-leave-policy",
    auth: COMPANY_SIDE,
    permissions: role("leave_policy_list", "leave_policy_upsert"),
    handler(ctx) {
      const body = ctx.body;
      const problems = {};
      const name = String(body.policyName ?? "").trim();
      if (name.length < 2 || name.length > 50 || !POLICY_NAME.test(name)) problems.policyName = "Policy name must be 2 to 50 letters or numbers.";
      if (![1, 2, 3].includes(Number(body.leaveYearType))) problems.leaveYearType = "Leave year type is required.";
      if (![1, 2, 3].includes(Number(body.applicableFor))) problems.applicableFor = "Applicable for is required.";
      if (Number(body.leaveYearType) === 2 && !YMD.test(String(body.financialYearStart ?? ""))) problems.financialYearStart = "Financial year start is required.";
      const types = Array.isArray(body.leaveTypes) ? body.leaveTypes : [];
      if (types.length === 0) problems.leaveTypes = "At least one leave type is required.";
      types.forEach((type, index) => {
        const days = Number(type?.numberOfDaysPerYear);
        if (!String(type?.leaveName ?? "").trim() || String(type.leaveName).length > 50) problems[`leaveTypes.${index}.leaveName`] = "Leave name is required.";
        if (!/^[A-Z]{1,10}$/.test(String(type?.leaveCode ?? ""))) problems[`leaveTypes.${index}.leaveCode`] = "Leave code must be capital letters.";
        if (!Number.isInteger(days) || days < 1 || days > 365) problems[`leaveTypes.${index}.numberOfDaysPerYear`] = "Days must be 1 to 365.";
        if (Number(type?.carryForwardDays) > days) problems[`leaveTypes.${index}.carryForwardDays`] = "Carry forward cannot exceed days.";
      });
      if (Object.keys(problems).length > 0) fail(422, problems);
      const company = companyOf(ctx.user);
      if (policies(ctx.db).some((entry) => entry.companyId === company && entry.isDeleted === 0 && entry.policyName.toLowerCase() === name.toLowerCase())) fail(400, ctx.t("pay.policy_name_taken"));
      const _id = newId();
      const policy = {
        _id,
        companyId: company,
        policyName: name,
        usableFor: Number(body.applicableFor),
        applicableFor: Number(body.applicableFor),
        leaveYearType: Number(body.leaveYearType),
        financialYearStart: Number(body.leaveYearType) === 2 ? body.financialYearStart : null,
        isActive: 1,
        isDeleted: 0,
        createdAt: nowIso(),
        leaveTypes: types.map((type) => ({
          _id: leaveTypeId(_id, type.leaveCode),
          leaveCode: type.leaveCode,
          leaveName: String(type.leaveName).trim(),
          days: Number(type.numberOfDaysPerYear),
          numberOfDaysPerYear: Number(type.numberOfDaysPerYear),
          leaveType: Number(type.leaveType) === 0 ? 0 : 1,
          eligibleAfterDays: Number(type.eligibleAfterDays) || 0,
          carryForwardDays: Number(type.carryForwardDays) || 0,
          medicalDocumentRequired: Boolean(type.medicalDocumentRequired),
          advanceNoticeRequired: Boolean(type.advanceNoticeRequired),
          advanceNoticeDays: Array.isArray(type.advanceNoticeDays) ? type.advanceNoticeDays : [],
          status: 1,
        })),
      };
      policies(ctx.db).push(policy);
      return { message: "pay.policy_created", data: { policyId: _id, _id, policy: policyRow(policy), leaveTypes: typesOf(policy) } };
    },
  },
];

/* Payroll: wages and bank details -------------------------------------------------------------- */

const settingsOf = (db) => pay(db).payrollSettings;

function personRef(db, id) {
  const person = personOf(db, id);
  if (!person) return null;
  return {
    _id: person._id,
    name: person.name,
    email: person.email,
    mobile: person.mobile,
    userType: person.userType,
    isActive: person.isActive,
    isDeleted: person.isDeleted,
    guardDetails: {
      guardNumber: person.guard?.guardNumber ?? person.supervisor?.supervisorNumber ?? "",
      guardType: person.guardType ?? (person.userType === SITE_SUPERVISOR ? { title: "Site supervisor" } : null),
      joinDate: person.guard?.joinDate ?? person.supervisor?.joinDate ?? person.createdAt ?? null,
    },
  };
}

const settingRow = (db, setting) => ({
  _id: setting._id,
  assigneeId: setting.assigneeId,
  assigneeUserType: setting.assigneeUserType,
  guardDetails: personRef(db, setting.assigneeId),
  basicWage: setting.basicWage,
  grossWage: setting.grossWage,
  netWage: setting.netWage,
  effectedDate: setting.effectedDate,
  bankDetails: setting.bankDetails,
});

function findSetting(ctx, id) {
  const setting = settingsOf(ctx.db).find((entry) => entry._id === id && entry.companyId === companyOf(ctx.user));
  if (!setting) fail(404, ctx.t("pay.setting_not_found"));
  return setting;
}

const settingFor = (db, personId) => settingsOf(db).find((entry) => entry.assigneeId === personId) ?? null;

/** The first month whose wages may still change: after the last released one. */
function minMonth(db, personId) {
  const released = pay(db)
    .salaries.filter((entry) => entry.guardId === personId && entry.isSalaryGiven)
    .map((entry) => monthKey(entry.month, entry.year))
    .sort();
  const last = released.at(-1);
  if (!last) return today().slice(0, 7);
  return addMonths(`${last}-01`, 1).slice(0, 7);
}

const money = (value) => /^\d{1,7}(\.\d{1,3})?$/.test(String(value ?? "").trim()) && Number(value) >= 0;

const payrollExactRoutes = [
  {
    method: "GET",
    path: "/payroll/payroll-setting/list",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list"),
    handler(ctx) {
      const type = typeFilter(ctx.query) ?? GUARD;
      const search = searchOf(ctx.query);
      const company = companyOf(ctx.user);
      const rows = settingsOf(ctx.db)
        .filter((entry) => entry.companyId === company && entry.assigneeUserType === type)
        .filter((entry) => {
          const person = personOf(ctx.db, entry.assigneeId);
          return person && person.isDeleted === 0 && (!search || search.test(person.name) || search.test(person.email ?? ""));
        })
        .sort((a, b) => nameOf(ctx.db, a.assigneeId).localeCompare(nameOf(ctx.db, b.assigneeId)));
      const { data, meta } = paging(ctx.query, rows);
      return { message: "pay.setting_list", data: data.map((row) => settingRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/payroll/payroll-setting/get",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list"),
    handler(ctx) {
      return { message: "pay.setting_found", data: settingRow(ctx.db, findSetting(ctx, String(ctx.query.payrollSettingId ?? ""))) };
    },
  },
  {
    method: "PUT",
    path: "/payroll/payroll-setting/update",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_setting_update"),
    handler(ctx) {
      const body = ctx.body;
      if (!OBJECT_ID.test(String(body.payrollSettingId ?? ""))) fail(422, { payrollSettingId: "Payroll setting id is required." });
      const setting = findSetting(ctx, body.payrollSettingId);
      const problems = {};
      for (const key of ["basicWage", "grossWage", "netWage"]) if (!money(body[key])) problems[key] = "Enter a valid amount.";
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(body.effectedDate ?? ""))) problems.effectedDate = "Month is required.";
      const bank = body.bankDetails ?? {};
      // updatePayrollSettingValidator: 9 to 18 digits (the month run's bank form takes 16 to 30).
      if (bank.accountNumber && !/^\d{9,18}$/.test(String(bank.accountNumber))) problems["bankDetails.accountNumber"] = "Account number must be 9 to 18 digits.";
      if (Object.keys(problems).length > 0) fail(422, problems);
      if (String(body.effectedDate) < minMonth(ctx.db, setting.assigneeId)) fail(400, ctx.t("pay.month_paid"));
      setting.revisions = [{ basicWage: setting.basicWage, grossWage: setting.grossWage, netWage: setting.netWage, effectedDate: setting.effectedDate }, ...(setting.revisions ?? [])];
      Object.assign(setting, {
        basicWage: round2(body.basicWage),
        grossWage: round2(body.grossWage),
        netWage: round2(body.netWage),
        effectedDate: body.effectedDate,
        bankDetails: {
          accountNumber: String(bank.accountNumber || setting.bankDetails.accountNumber || ""),
          accountHolderName: String(bank.accountHolderName || setting.bankDetails.accountHolderName || ""),
          bankName: String(bank.bankName || setting.bankDetails.bankName || ""),
          swiftCode: String(bank.swiftCode || setting.bankDetails.swiftCode || ""),
        },
      });
      return { message: "pay.setting_updated", data: settingRow(ctx.db, setting) };
    },
  },
  {
    method: "GET",
    path: "/payroll/payroll-setting/history",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_history_list"),
    handler(ctx) {
      const person = findCompanyPerson(ctx, ctx.query.guardId);
      const setting = settingFor(ctx.db, person._id);
      const records = setting
        ? [{ basicWage: setting.basicWage, grossWage: setting.grossWage, netWage: setting.netWage, effectedDate: setting.effectedDate, isCurrent: true }, ...(setting.revisions ?? []).map((entry) => ({ ...entry, isCurrent: false }))]
        : [];
      return { message: "pay.history_found", data: { employee: { _id: person._id, name: person.name, email: person.email, mobile: person.mobile }, records } };
    },
  },
];

/* Payroll: the month run ------------------------------------------------------------------------ */

const salaryOf = (db, guardId, month, year) => pay(db).salaries.find((entry) => entry.guardId === guardId && entry.month === month && entry.year === year) ?? null;

function salaryRecord(db, guardId, month, year) {
  let row = salaryOf(db, guardId, month, year);
  if (!row) {
    row = { guardId, month, year, isSalaryGiven: false, isEmailSent: false, bonus: 0, bonusNote: "", overTimeAmount: 0 };
    pay(db).salaries.push(row);
  }
  return row;
}

const inMonth = (iso, month, year) => {
  const day = ymd(iso);
  return Number(day.slice(5, 7)) === month && Number(day.slice(0, 4)) === year;
};

function penaltyTotal(db, guardId, month, year) {
  const standard = pay(db)
    .penalties.filter((row) => row.guardId === guardId && row.status === 2 && row.isDeleted === 0 && inMonth(row.date, month, year))
    .reduce((sum, row) => sum + Number(row.companyPenaltyAmount ?? row.sitePenaltyAmount ?? 0), 0);
  const tasks = pay(db)
    .taskPenalties.filter((row) => row.guardId === guardId && row.incompletePenaltyDecision === 1 && inMonth(row.startDate, month, year))
    .reduce((sum, row) => sum + Number(row.incompletePenaltyAmount ?? 0), 0);
  return round2(standard + tasks);
}

function unpaidLeaveDays(db, guardId, month, year) {
  return leavesOf(db)
    .filter((row) => row.assigneeId === guardId && !row.isCancelled && row.companyStatus === 2)
    .reduce((sum, row) => sum + row.leaveDate.filter((entry) => inMonth(entry.date, month, year)).reduce((days, entry) => days + (Number(entry.durationType) === 3 ? 1 : 0.5), 0), 0);
}

function summaryOf(db, guardId, month, year) {
  const setting = settingFor(db, guardId);
  const salary = salaryOf(db, guardId, month, year);
  const net = Number(setting?.netWage ?? 0);
  // A stored penalty total (from the bonus form) wins, as on the server.
  const penalty = salary && salary.penaltyDeductions !== undefined ? Number(salary.penaltyDeductions) : penaltyTotal(db, guardId, month, year);
  const overtime = Number(salary?.overTimeAmount ?? 0);
  const bonus = Number(salary?.bonus ?? 0);
  return {
    totalWage: net,
    presentDaysWage: round2(net - unpaidLeaveDays(db, guardId, month, year) * 0),
    overTimeAmount: overtime,
    bonus,
    leaveDeductions: 0,
    absentDeductions: 0,
    penaltyDeductions: round2(penalty),
    taxAmount: 0,
    netSalary: round2(net + overtime + bonus - penalty),
  };
}

function runPeople(ctx) {
  const type = typeFilter(ctx.query) ?? GUARD;
  return companyPeople(ctx, type).filter((person) => person.isActive === 1);
}

function runRow(db, person, month, year) {
  const setting = settingFor(db, person._id);
  const salary = salaryOf(db, person._id, month, year);
  return {
    guard: personRef(db, person._id),
    payrollSetting: setting ? settingRow(db, setting) : null,
    payrollSummary: setting ? summaryOf(db, person._id, month, year) : null,
    isSalaryGiven: Boolean(salary?.isSalaryGiven),
    isEmailSent: Boolean(salary?.isEmailSent),
    bonus: Number(salary?.bonus ?? 0),
    bonusNote: salary?.bonusNote ?? "",
  };
}

function readMonth(ctx, source) {
  const month = Number(source.month);
  const year = Number(source.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000) fail(422, { month: "Month and year are required." });
  return { month, year };
}

/** The server refuses the current or a future month, in UTC (Backend changes needed: the company zone). */
const monthEndedUtc = ({ month, year }) => {
  const now = new Date();
  return year < now.getUTCFullYear() || (year === now.getUTCFullYear() && month < now.getUTCMonth() + 1);
};

const hasPendingLeave = (db, guardId, month, year) =>
  leavesOf(db).some((row) => row.assigneeId === guardId && !row.isCancelled && row.companyStatus === 1 && [2, 3, 4].includes(shownSiteStatus(row)) && row.leaveDate.some((entry) => inMonth(entry.date, month, year)));

const runRoutes = [
  {
    method: "GET",
    path: "/payroll/monthly-status",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const year = Number(ctx.query.year) || new Date().getUTCFullYear();
      const list = runPeople(ctx).filter((person) => settingFor(ctx.db, person._id));
      const data = Array.from({ length: 12 }, (_, index) => {
        const month = index + 1;
        const paid = list.filter((person) => salaryOf(ctx.db, person._id, month, year)?.isSalaryGiven).length;
        const status = list.length === 0 ? "NO_EMPLOYEES" : paid === 0 ? "PENDING" : paid >= list.length ? "COMPLETED" : "PARTIAL";
        return { month, year, totalGuards: list.length, paid, status };
      });
      return { message: "pay.status_found", data };
    },
  },
  {
    method: "GET",
    path: "/payroll/dashboard-summary",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.query);
      // People with wages, as the month cards count them.
      const list = runPeople(ctx).filter((person) => settingFor(ctx.db, person._id));
      const unpaid = list.filter((person) => !salaryOf(ctx.db, person._id, month, year)?.isSalaryGiven);
      const totalBankTransfer = round2(unpaid.reduce((sum, person) => sum + summaryOf(ctx.db, person._id, month, year).netSalary, 0));
      return { message: "pay.summary_found", data: { totalGuards: list.length, guardToBePaid: unpaid.length, totalBankTransfer } };
    },
  },
  {
    method: "GET",
    path: "/payroll/bulk-monthly-summary",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.query);
      const search = searchOf(ctx.query);
      const rows = runPeople(ctx)
        .filter((person) => !search || search.test(person.name) || search.test(person.email ?? ""))
        .sort((a, b) => a.name.localeCompare(b.name));
      const { data, meta } = paging(ctx.query, rows);
      return { message: "pay.summary_found", data: data.map((person) => runRow(ctx.db, person, month, year)), meta };
    },
  },
  {
    method: "POST",
    path: "/payroll/calculate-salary",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.body);
      for (const person of runPeople({ ...ctx, query: ctx.body })) {
        const salary = salaryOf(ctx.db, person._id, month, year);
        if (salary && !salary.isSalaryGiven) delete salary.penaltyDeductions;
      }
      delete pay(ctx.db).stale[monthKey(month, year)];
      return { message: "pay.calculated" };
    },
  },
  {
    method: "POST",
    path: "/payroll/release-bulk",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const chosen = readMonth(ctx, ctx.body);
      const ids = Array.isArray(ctx.body.guardIds) ? ctx.body.guardIds.filter((id) => OBJECT_ID.test(String(id))) : [];
      if (ids.length === 0) fail(422, { guardIds: "Choose at least one employee." });
      if (!monthEndedUtc(chosen)) fail(400, ctx.t("pay.month_not_ended"));
      if (pay(ctx.db).stale[monthKey(chosen.month, chosen.year)]) fail(400, "recalculation_required");
      const failures = [];
      for (const id of ids) {
        const person = personOf(ctx.db, id);
        if (!person || person.companyId !== companyOf(ctx.user)) {
          failures.push({ guardId: id, name: "", error: ctx.t("pay.person_not_found") });
          continue;
        }
        const setting = settingFor(ctx.db, id);
        if (!setting || !setting.netWage) {
          failures.push({ guardId: id, name: person.name, error: ctx.t("pay.net_wage_missing"), code: "NET_WAGE_NOT_SET" });
          continue;
        }
        const salary = salaryRecord(ctx.db, id, chosen.month, chosen.year);
        if (salary.isSalaryGiven) {
          failures.push({ guardId: id, name: person.name, error: ctx.t("pay.already_released") });
          continue;
        }
        if (hasPendingLeave(ctx.db, id, chosen.month, chosen.year)) {
          failures.push({ guardId: id, name: person.name, error: ctx.t("pay.leave_pending") });
          continue;
        }
        Object.assign(salary, { isSalaryGiven: true, givenAt: nowIso(), penaltyDeductions: summaryOf(ctx.db, id, chosen.month, chosen.year).penaltyDeductions });
      }
      return { message: "pay.released", data: failures };
    },
  },
  {
    method: "GET",
    path: "/payroll/incomplete-task-penalties",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.query);
      const ids = String(ctx.query.guardIds ?? "").split(",").filter((id) => OBJECT_ID.test(id));
      const data = pay(ctx.db)
        .openTasks.filter((row) => !row.decided && row.month === month && row.year === year && ids.includes(row.guardId))
        .map((row) => ({ _id: row._id, guardId: row.guardId, guardName: nameOf(ctx.db, row.guardId), taskTitle: row.taskTitle, startDate: row.startDate, deadlineAt: row.deadlineAt }));
      return { message: "pay.tasks_found", data };
    },
  },
  {
    method: "POST",
    path: "/payroll/incomplete-task-penalties/decide",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.body);
      const decisions = Array.isArray(ctx.body.decisions) ? ctx.body.decisions : [];
      if (decisions.length === 0) fail(422, { decisions: "Decisions are required." });
      for (const [index, entry] of decisions.entries()) {
        if (entry?.applyPenalty) {
          if (!(Number(entry.penaltyAmount) > 0)) fail(422, { [`decisions.${index}.penaltyAmount`]: "Penalty amount must be above 0." });
          const comments = String(entry.comments ?? "").trim();
          if (comments.length < 5 || comments.length > 500) fail(422, { [`decisions.${index}.comments`]: "Comments must be 5 to 500 characters." });
        }
      }
      for (const entry of decisions) {
        const task = pay(ctx.db).openTasks.find((row) => row._id === entry.scheduledTaskId && row.month === month && row.year === year);
        if (!task || task.decided) continue;
        task.decided = true;
        const person = personOf(ctx.db, task.guardId);
        pay(ctx.db).taskPenalties.push({
          _id: task._id,
          companyId: companyOf(ctx.user),
          guardId: task.guardId,
          assigneeUserType: person?.userType ?? GUARD,
          taskId: newId(),
          taskTitle: task.taskTitle,
          startDate: task.startDate,
          endDate: task.deadlineAt,
          status: 3,
          incompletePenaltyDecision: entry.applyPenalty ? 1 : 2,
          incompletePenaltyAmount: entry.applyPenalty ? round2(entry.penaltyAmount) : null,
          incompletePenaltyComments: String(entry.comments ?? "").trim(),
          incompletePenaltyDecidedAt: nowIso(),
          decidedById: ctx.user._id,
          revokeReason: "",
          createdAt: task.startDate,
        });
      }
      return { message: "pay.tasks_decided" };
    },
  },
  {
    method: "POST",
    path: "/payroll/send-payslip-email",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.body);
      const ids = Array.isArray(ctx.body.guardIds) ? ctx.body.guardIds : [];
      for (const id of ids) {
        const salary = salaryOf(ctx.db, id, month, year);
        if (salary?.isSalaryGiven) salary.isEmailSent = true;
      }
      return { message: "pay.emails_sent" };
    },
  },
  {
    method: "POST",
    path: "/payroll/update-overtime-bonus",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_release"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.body);
      const guards = Array.isArray(ctx.body.guards) ? ctx.body.guards : [];
      for (const [index, entry] of guards.entries()) {
        const bonus = Number(entry?.bonus ?? 0);
        const note = String(entry?.bonusNote ?? "");
        if (!(bonus >= 0)) fail(422, { [`guards.${index}.bonus`]: "Bonus must be 0 or more." });
        if (note.length > 200) fail(422, { [`guards.${index}.bonusNote`]: "Bonus note can be up to 200 characters." });
        if (bonus > 0 && note.trim().length < 2) fail(422, { [`guards.${index}.bonusNote`]: "Bonus note is required with a bonus." });
      }
      for (const entry of guards) {
        const person = findCompanyPerson(ctx, entry.id);
        const salary = salaryRecord(ctx.db, person._id, month, year);
        if (salary.isSalaryGiven) fail(400, ctx.t("pay.salary_released_locked"));
        salary.bonus = round2(entry.bonus ?? 0);
        salary.bonusNote = String(entry.bonusNote ?? "").trim();
        // As on the server: left out, the penalty total becomes 0.
        salary.penaltyDeductions = round2(entry.penaltyDeductions ?? 0);
      }
      return { message: "pay.bonus_saved" };
    },
  },
  {
    method: "GET",
    path: "/payroll/monthly-summary",
    auth: COMPANY_SIDE,
    permissions: role("payroll_setting_list", "payroll_summary"),
    handler(ctx) {
      const { month, year } = readMonth(ctx, ctx.query);
      const person = findCompanyPerson(ctx, ctx.query.guardId);
      const setting = settingFor(ctx.db, person._id);
      if (!setting) fail(400, ctx.t("pay.setting_not_found"));
      const salary = salaryOf(ctx.db, person._id, month, year);
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const leaveCount = unpaidLeaveDays(ctx.db, person._id, month, year);
      return {
        message: "pay.slip_found",
        data: {
          guard: personRef(ctx.db, person._id),
          payrollSetting: settingRow(ctx.db, setting),
          summary: { totalWorkingDays: days - 4, totalPresentDays: Math.max(0, days - 4 - leaveCount), totalLeaves: leaveCount, totalHolidays: 4 },
          payrollSummary: summaryOf(ctx.db, person._id, month, year),
          isSalaryGiven: Boolean(salary?.isSalaryGiven),
          isEmailSent: Boolean(salary?.isEmailSent),
          bonus: Number(salary?.bonus ?? 0),
          bonusNote: salary?.bonusNote ?? "",
        },
      };
    },
  },
];

const payslipFileRoute = {
  method: "GET",
  pattern: /^\/payroll\/download-salary-slip$/,
  auth: COMPANY_SIDE,
  permissions: role("payroll_setting_list", "payroll_summary"),
  handler(ctx) {
    const { month, year } = readMonth(ctx, ctx.query);
    const person = findCompanyPerson(ctx, ctx.query.guardId);
    const salary = salaryOf(ctx.db, person._id, month, year);
    if (!salary?.isSalaryGiven) fail(400, ctx.t("pay.slip_not_released"));
    const summary = summaryOf(ctx.db, person._id, month, year);
    // The server names the file after the current month (Backend changes needed); the portal renames it.
    const current = new Date();
    return {
      file: {
        name: `salary-slip-${current.getUTCMonth() + 1}-${current.getUTCFullYear()}.pdf`,
        format: 2,
        body: pdfBytes(`Payslip ${person.name} ${month}/${year} Net ${summary.netSalary} KWD`),
      },
    };
  },
};

const datelimitRoute = {
  method: "GET",
  pattern: /^\/payroll\/payroll-setting\/date-limit\/(?<id>[a-f0-9]{24})$/,
  auth: COMPANY_SIDE,
  permissions: role("payroll_setting_list"),
  handler(ctx) {
    const person = findCompanyPerson(ctx, ctx.params.id);
    return { message: "pay.setting_found", data: { minDate: minMonth(ctx.db, person._id) } };
  },
};

/* Penalties ------------------------------------------------------------------------------------- */

const optionsOf = (db) => [...(db.companyTime?.penaltyOptions ?? []), ...pay(db).penaltyOptions];
const optionTitle = (option) => (typeof option?.title === "string" ? option.title : (option?.title?.en ?? ""));
const isOther = (option) => /^others?$/i.test(optionTitle(option).trim());

function penaltyRow(db, row) {
  const option = optionsOf(db).find((entry) => entry._id === row.penaltyOptionId);
  return {
    _id: row._id,
    guardId: ref(db, row.guardId),
    guardName: nameOf(db, row.guardId),
    assigneeUserType: row.assigneeUserType,
    siteManagementId: row.siteManagementId ? { _id: row.siteManagementId, name: siteName(db, row.siteManagementId) } : null,
    siteName: row.siteManagementId ? siteName(db, row.siteManagementId) : "",
    penaltyOptionId: option ? { _id: option._id, title: option.title, amount: option.amount } : null,
    sitePenaltyAmount: row.sitePenaltyAmount,
    companyPenaltyAmount: row.companyPenaltyAmount,
    status: row.status,
    date: row.date,
    comments: row.comments,
    rejectReason: row.rejectReason,
    revokeReason: row.revokeReason,
    createdBy: ref(db, row.createdById),
    createdByName: nameOf(db, row.createdById),
    actionBy: ref(db, row.actionById),
    actionByName: nameOf(db, row.actionById),
    actionAt: row.actionAt,
    attachments: row.attachments ?? [],
    source: row.source,
    companyName: "",
    isDayFinalAttendanceAction: Boolean(row.isDayFinalAttendanceAction),
    hasPreviousDayFinalAction: Boolean(row.previous),
    previousDayFinalActionLabel: row.previous?.label ?? null,
    previousDayFinalRejectionActionType: row.previous?.type ?? null,
    previousDayFinalPenaltyAmount: row.previous?.amount ?? null,
    createdAt: row.createdAt,
  };
}

function penaltyList(ctx) {
  const { query, db } = ctx;
  const company = ctx.user.userType === SITE_MANAGEMENT ? ctx.user.companyId : companyOf(ctx.user);
  const site = ownSite(ctx.user);
  const type = typeFilter(query);
  const search = searchOf(query);
  const status = Number(query.status) || null;
  const siteId = site ?? (OBJECT_ID.test(String(query.siteId ?? "")) ? query.siteId : null);
  const from = YMD.test(String(query.fromDate ?? "")) ? query.fromDate : "";
  const to = YMD.test(String(query.toDate ?? "")) ? query.toDate : "";
  return pay(db)
    .penalties.filter((row) => row.companyId === company && row.isDeleted === 0)
    .filter((row) => !type || row.assigneeUserType === type)
    .filter((row) => !siteId || row.siteManagementId === siteId)
    .filter((row) => !status || row.status === status)
    .filter((row) => (!from || ymd(row.date) >= from) && (!to || ymd(row.date) <= to))
    .filter((row) => !search || search.test(nameOf(db, row.guardId)))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function findPenalty(ctx, id) {
  const company = ctx.user.userType === SITE_MANAGEMENT ? ctx.user.companyId : companyOf(ctx.user);
  const row = pay(ctx.db).penalties.find((entry) => entry._id === id && entry.companyId === company && entry.isDeleted === 0);
  const site = ownSite(ctx.user);
  if (!row || (site && row.siteManagementId !== site)) fail(404, ctx.t("penalty.not_found"));
  return row;
}

const salaryReleasedOn = (db, guardId, iso) => {
  const { month, year } = monthOfDay(ymd(iso));
  return Boolean(salaryOf(db, guardId, month, year)?.isSalaryGiven);
};

const markStale = (db, iso) => {
  const { month, year } = monthOfDay(ymd(iso));
  pay(db).stale[monthKey(month, year)] = true;
};

const penaltyExactRoutes = [
  {
    method: "GET",
    path: "/penalties",
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: role("penalty_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, penaltyList(ctx));
      return { message: "penalty.list", data: data.map((row) => penaltyRow(ctx.db, row)), meta };
    },
  },
  {
    method: "POST",
    path: "/penalties",
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: role("penalty_add"),
    handler(ctx) {
      const body = ctx.body;
      const site = ownSite(ctx.user);
      const company = site ? ctx.user.companyId : companyOf(ctx.user);
      const person = personOf(ctx.db, String(body.guardId ?? ""));
      if (!person || person.isDeleted !== 0 || person.companyId !== company) fail(404, ctx.t("pay.person_not_found"));
      const option = optionsOf(ctx.db).find((entry) => entry._id === body.penaltyOptionId && entry.isActive === 1);
      if (!option) fail(400, ctx.t("penalty.option_not_found"));
      const amount = Number(body.penaltyAmount);
      if (!(amount > 0)) fail(422, { penaltyAmount: "Penalty amount must be above 0." });
      const day = String(body.date ?? "");
      if (!YMD.test(day) || day > today() || day < firstOfLastMonth()) fail(400, ctx.t("penalty.date_range"));
      const comments = String(body.comments ?? "").trim();
      if (isOther(option) && comments.length < 5) fail(400, ctx.t("penalty.comments_required"));
      const setting = settingFor(ctx.db, person._id);
      if (!setting || !setting.netWage) fail(400, ctx.t("penalty.salary_required"));
      if (amount > setting.netWage) fail(400, ctx.t("penalty.amount_exceeds_monthly_salary"));
      if (salaryReleasedOn(ctx.db, person._id, midnight(day))) fail(400, ctx.t("penalty.salary_released"));
      const createdAt = nowIso();
      const row = {
        _id: newId(),
        companyId: company,
        guardId: person._id,
        assigneeUserType: person.userType,
        siteManagementId: site ?? (OBJECT_ID.test(String(body.siteManagementId ?? "")) ? body.siteManagementId : siteOf(person)),
        penaltyOptionId: option._id,
        sitePenaltyAmount: round2(amount),
        // The company's penalties are approved at once; site management's wait for the company.
        companyPenaltyAmount: site ? null : round2(amount),
        status: site ? 1 : 2,
        date: midnight(day),
        comments,
        rejectReason: "",
        revokeReason: "",
        createdById: ctx.user._id,
        actionById: site ? null : ctx.user._id,
        actionAt: site ? null : createdAt,
        source: 1,
        attachments: [],
        isDayFinalAttendanceAction: false,
        previous: null,
        isDeleted: 0,
        createdAt,
      };
      pay(ctx.db).penalties.push(row);
      if (!site) markStale(ctx.db, row.date);
      return { message: "penalty.created", data: penaltyRow(ctx.db, row) };
    },
  },
  {
    method: "GET",
    path: "/penalty-options",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN, ...COMPANY_SIDE],
    permissions: role("penalty_option_list"),
    handler(ctx) {
      const search = searchOf(ctx.query);
      const active = Number(ctx.query.isActive) || null;
      const rows = optionsOf(ctx.db)
        .filter((row) => !search || Object.values(typeof row.title === "string" ? { en: row.title } : row.title).some((title) => search.test(String(title))))
        .filter((row) => !active || row.isActive === active)
        .sort((a, b) => (a.amount ?? Number.MAX_SAFE_INTEGER) - (b.amount ?? Number.MAX_SAFE_INTEGER));
      const { data, meta } = paging(ctx.query, rows);
      return { message: "penalty.options_list", data, meta };
    },
  },
  {
    method: "GET",
    path: "/task/incomplete-task-penalties",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD],
    permissions: role("penalty_list"),
    handler(ctx) {
      const { query, db } = ctx;
      const company = companyOf(ctx.user);
      const type = typeFilter(query) ?? GUARD;
      const search = searchOf(query);
      const decision = Number(query.decision) || null;
      const from = YMD.test(String(query.startDate ?? "")) ? query.startDate : "";
      const to = YMD.test(String(query.endDate ?? "")) ? query.endDate : "";
      const byStart = String(query.dateField ?? "").toLowerCase().startsWith("start");
      const rows = pay(db)
        .taskPenalties.filter((row) => row.companyId === company && row.assigneeUserType === type)
        .filter((row) => !decision || row.incompletePenaltyDecision === decision)
        .filter((row) => {
          const day = ymd(byStart ? row.startDate : row.incompletePenaltyDecidedAt);
          return (!from || day >= from) && (!to || day <= to);
        })
        .filter((row) => !search || search.test(nameOf(db, row.guardId)) || search.test(row.taskTitle))
        .sort((a, b) => String(b.incompletePenaltyDecidedAt).localeCompare(String(a.incompletePenaltyDecidedAt)));
      const { data, meta } = paging(query, rows);
      return {
        message: "task.penalties_list",
        data: data.map((row) => ({
          _id: row._id,
          startDate: row.startDate,
          endDate: row.endDate,
          status: row.status,
          incompletePenaltyDecision: row.incompletePenaltyDecision,
          incompletePenaltyAmount: row.incompletePenaltyAmount,
          incompletePenaltyComments: row.incompletePenaltyComments,
          incompletePenaltyDecidedAt: row.incompletePenaltyDecidedAt,
          guard: ref(db, row.guardId),
          task: { _id: row.taskId, title: row.taskTitle },
          decidedBy: ref(db, row.decidedById),
          createdAt: row.createdAt,
        })),
        meta,
      };
    },
  },
  {
    method: "POST",
    path: "/task/incomplete-task-penalties/revoke",
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const id = String(ctx.body.scheduledTaskId ?? "");
      const reason = String(ctx.body.revokeReason ?? "").trim();
      if (!/\p{L}/u.test(reason)) fail(422, { revokeReason: ctx.t("penalty.revoke_reason") });
      const row = pay(ctx.db).taskPenalties.find((entry) => entry._id === id && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("penalty.not_found"));
      if (row.incompletePenaltyDecision !== 1) fail(400, ctx.t("task.penalty_not_applied"));
      if (salaryReleasedOn(ctx.db, row.guardId, row.startDate)) fail(400, ctx.t("penalty.salary_released"));
      row.incompletePenaltyDecision = 3;
      row.revokeReason = reason.slice(0, 500);
      row.incompletePenaltyDecidedAt = nowIso();
      row.decidedById = ctx.user._id;
      return { message: "task.penalty_revoked" };
    },
  },
];

const penaltyDynamicRoutes = [
  {
    method: "GET",
    pattern: /^\/penalties\/export$/,
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: role("penalty_list"),
    handler(ctx) {
      const rows = penaltyList(ctx).map((row) => penaltyRow(ctx.db, row));
      return file("penalties", Number(ctx.query.exportType), [
        "Name,Penalty type,Amount,Day,Site,Status",
        ...rows.map((row) => csv([row.guardName, optionTitle(row.penaltyOptionId), row.companyPenaltyAmount ?? row.sitePenaltyAmount, ymd(row.date), row.siteName, row.status])),
      ]);
    },
  },
  {
    method: "GET",
    pattern: /^\/penalties\/salary-limit\/(?<id>[a-f0-9]{24})$/,
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: role("penalty_add"),
    handler(ctx) {
      const company = ctx.user.userType === SITE_MANAGEMENT ? ctx.user.companyId : companyOf(ctx.user);
      const person = personOf(ctx.db, ctx.params.id);
      if (!person || person.isDeleted !== 0 || person.companyId !== company) fail(404, ctx.t("pay.person_not_found"));
      const setting = settingFor(ctx.db, person._id);
      const day = YMD.test(String(ctx.query.date ?? "")) ? ctx.query.date : today();
      const { month, year } = monthOfDay(day);
      return {
        message: "penalty.limit_found",
        data: { hasSalary: Boolean(setting?.netWage), monthlySalary: setting?.netWage ?? 0, daysInMonth: new Date(Date.UTC(year, month, 0)).getUTCDate(), maxPenaltyAmount: setting?.netWage ?? 0 },
      };
    },
  },
  {
    method: "GET",
    pattern: /^\/penalties\/(?<id>[a-f0-9]{24})$/,
    auth: [...COMPANY_SIDE, SITE_MANAGEMENT],
    permissions: role("penalty_view"),
    handler(ctx) {
      return { message: "penalty.found", data: penaltyRow(ctx.db, findPenalty(ctx, ctx.params.id)) };
    },
  },
  {
    method: "PATCH",
    pattern: /^\/penalties\/(?<id>[a-f0-9]{24})\/review$/,
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const row = findPenalty(ctx, ctx.params.id);
      const status = Number(ctx.body.status);
      if (![2, 3].includes(status)) fail(422, { status: "Status must be 2 or 3." });
      if (row.status !== 1) fail(400, ctx.t("penalty.not_pending"));
      if (status === 2) {
        const amount = Number(ctx.body.companyPenaltyAmount);
        if (!(amount > 0)) fail(422, { companyPenaltyAmount: "Penalty amount must be above 0." });
        const setting = settingFor(ctx.db, row.guardId);
        if (setting && amount > setting.netWage) fail(400, ctx.t("penalty.amount_exceeds_monthly_salary"));
        row.companyPenaltyAmount = round2(amount);
      } else {
        const reason = String(ctx.body.rejectReason ?? "").trim();
        if (reason.length < 2) fail(422, { rejectReason: "Reject reason is required." });
        row.rejectReason = reason.slice(0, 500);
      }
      row.status = status;
      row.actionById = ctx.user._id;
      row.actionAt = nowIso();
      markStale(ctx.db, row.date);
      return { message: "penalty.reviewed", data: penaltyRow(ctx.db, row) };
    },
  },
  {
    method: "PATCH",
    pattern: /^\/penalties\/(?<id>[a-f0-9]{24})\/revoke$/,
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const row = findPenalty(ctx, ctx.params.id);
      const reason = String(ctx.body.revokeReason ?? "").trim();
      // Any language (d4b303e): a letter is enough.
      if (!/\p{L}/u.test(reason)) fail(422, { revokeReason: ctx.t("penalty.revoke_reason") });
      if (row.status !== 2) fail(400, ctx.t("penalty.not_approved"));
      if (salaryReleasedOn(ctx.db, row.guardId, row.date)) fail(400, ctx.t("penalty.salary_released"));
      if (row.isDayFinalAttendanceAction && !["approve", "keep_previous"].includes(ctx.body.attendanceAction)) fail(422, { attendanceAction: ctx.t("penalty.attendance_action") });
      row.status = 4;
      row.revokeReason = reason.slice(0, 500);
      row.actionById = ctx.user._id;
      row.actionAt = nowIso();
      markStale(ctx.db, row.date);
      return { message: "penalty.revoked", data: penaltyRow(ctx.db, row) };
    },
  },
];

/** Batch C3's active options first (its tests pick by position), then this batch's. */
const activeOptionsRoute = {
  method: "GET",
  pattern: /^\/penalty-options\/active$/,
  auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
  handler(ctx) {
    return { message: "penalty.options_list", data: optionsOf(ctx.db).filter((row) => row.isActive === 1) };
  },
};

/* The dispatcher for paths with an id and for files -------------------------------------------- */

function translate(lang) {
  const table = { ...seed.messages.en, ...(lang === "ar" ? seed.messages.ar : {}) };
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

/** The seeded people of this batch's data, for the leave balance routes. */
const seededPeople = [...GUARDS, ...SUPERVISORS];

/** Practice evidence pictures for the seeded penalties (penalties/evidence_N.jpg). */
function serveEvidence({ res, url, method }) {
  const match = /evidence_(\d+)\.\w+$/.exec(url.pathname);
  if (!match || (method !== "GET" && method !== "HEAD")) {
    res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
    res.end();
    return;
  }
  const hue = (Number(match[1]) * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" fill="hsl(${hue} 30% 82%)"/><rect x="40" y="150" width="240" height="50" fill="hsl(${hue} 25% 60%)"/><circle cx="240" cy="70" r="26" fill="hsl(${hue} 40% 92%)"/><text x="160" y="182" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#1f2933">Practice photo ${match[1]}</text></svg>`;
  const body = Buffer.from(svg);
  res.writeHead(200, { "Content-Type": "image/svg+xml", "Content-Length": body.length, "Access-Control-Allow-Origin": "*" });
  res.end(method === "HEAD" ? undefined : body);
}

const routes = [
  { prefix: "/__s3/penalties/evidence_", handler: serveEvidence },
  { prefix: "/__s3/penalties/thumbnail/evidence_", handler: serveEvidence },
  { prefix: "/company-leave-policy/company-get-leave-policies", handler: dynamic([policyListRoute]) },
  { prefix: "/penalty-options/active", handler: dynamic([activeOptionsRoute]) },
  { prefix: "/penalties/", handler: dynamic(penaltyDynamicRoutes) },
  { prefix: "/leave/export", handler: dynamic([leaveDynamicRoutes[0]]) },
  { prefix: "/leave/leave-details/", handler: dynamic([leaveDynamicRoutes[1]]) },
  { prefix: "/leave/67", handler: dynamic([leaveDynamicRoutes[2]]) },
  { prefix: "/payroll/download-salary-slip", handler: dynamic([payslipFileRoute]) },
  { prefix: "/payroll/payroll-setting/date-limit/", handler: dynamic([datelimitRoute]) },
  ...seededPeople.map((id) => ({ prefix: `/gaurd/${id}/leave-balances`, handler: dynamic([balanceRoute(id)]) })),
  ...leaveExactRoutes,
  ...policyExactRoutes,
  ...payrollExactRoutes,
  ...runRoutes,
  ...penaltyExactRoutes,
];

export default routes;
