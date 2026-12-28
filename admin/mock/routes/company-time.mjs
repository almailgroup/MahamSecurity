/**
 * Time and attendance at a company on the practice server (batch C3): shifts, site instructions,
 * scheduling (list, add, edit, cancel, delete, change period), workforce availability, daily
 * attendance (list, day, time edits, session delete, manual entries, export), attendance approvals,
 * manual entry requests, selfie requests and peer checks, plus the practice selfie pictures under
 * /__s3/c3-selfies/. Auth types and role permissions follow backend/src/routes/...
 *
 * Paths with an id inside (`/selfie-reminders/:id/review`, `/peer-verifications/:id/close`) and the
 * file exports are served by a small dispatcher (`dynamic`) that signs in and opens the request
 * like the main router does.
 */
import { randomBytes } from "node:crypto";

import seedData from "../data/company-time.mjs";
import { open, seal } from "../lib/envelope.mjs";
import { allPeople, fail, findPerson, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import { companyDb, paging, pattern } from "./companies.mjs";

const { COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Kuwait has no daylight saving: the practice company's day is UTC+3. */
const ZONE_OFFSET = 3 * HOUR;

const role = (...names) => ({ [COMPANY_ROLE]: names });
const newId = () => randomBytes(12).toString("hex");

/* Helpers -------------------------------------------------------------------------------------- */

const time = (db) => {
  companyDb(db);
  db.companyTime ??= { shifts: [], instructions: [], schedules: [], days: [], approvals: [], manualEntries: [], selfieRequests: [], peerChecks: [], penaltyOptions: [] };
  return db.companyTime;
};

const companyOf = (user) => (user.userType === COMPANY ? user._id : user.companyId);
/** Site management sees its own site only. */
const ownSite = (user) => (user.userType === SITE_MANAGEMENT ? user._id : null);

/** The company day (YYYY-MM-DD) of an instant. */
const ymd = (value) => (value ? new Date(Date.parse(value) + ZONE_OFFSET).toISOString().slice(0, 10) : "");
const today = () => ymd(new Date().toISOString());
/** Midnight of a company day, as the server stores a date. */
const dayStart = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - ZONE_OFFSET).toISOString();
const at = (day, hhmm) => new Date(Date.parse(`${day}T${hhmm}:00Z`) - ZONE_OFFSET).toISOString();
const inRange = (day, from, to) => (!from || day >= from) && (!to || day <= to);

const newest = (a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")) || String(b._id).localeCompare(String(a._id));

function siteRef(db, id) {
  const site = (db.sites ?? []).find((entry) => entry._id === id);
  return site ? { _id: site._id, name: site.name, email: site.email, address: site.address ?? null } : null;
}

function personRef(db, id) {
  const person = allPeople(db).find((entry) => entry._id === id);
  return person ? { _id: person._id, name: person.name, email: person.email, mobile: person.mobile, userType: person.userType } : null;
}

const nameOf = (db, id) => allPeople(db).find((entry) => entry._id === id)?.name ?? "";

function shiftRef(db, id) {
  const shift = time(db).shifts.find((entry) => entry._id === id);
  return shift ? { _id: shift._id, shiftName: shift.shiftName, startTime: shift.startTime, endTime: shift.endTime } : null;
}

function searchOf(query) {
  const search = String(query.search ?? "").trim();
  return search ? pattern(search) : null;
}

function requireId(value, message) {
  const id = String(value ?? "");
  if (!OBJECT_ID.test(id)) fail(422, message);
  return id;
}

function kwd(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null;
}

/** The person's running schedule today, or the day's row. */
const scheduleFor = (db, personId, siteId, day) =>
  time(db).schedules.find(
    (row) => row.assigneeId === personId && row.isDeleted === 0 && row.isCancel === 1 && (!siteId || row.siteManagementId === siteId) && inRange(day, ymd(row.fromDate), ymd(row.toDate)),
  );

/** People checked in now (a session today with no check-out). */
function checkedIn(db, companyId, siteId) {
  const day = today();
  const ids = new Set();
  for (const row of time(db).days) {
    if (row.companyId !== companyId || row.isDeleted !== 0 || ymd(row.date) !== day) continue;
    if (siteId && row.siteId !== siteId) continue;
    if (row.attendances.some((entry) => entry.checkIn && !entry.checkOut)) ids.add(row.assigneeId);
  }
  return [...ids].map((id) => personRef(db, id)).filter(Boolean);
}

/* Shifts --------------------------------------------------------------------------------------- */

function shiftRow(db, shift) {
  return { ...shift, site: siteRef(db, shift.siteManagementId) };
}

function findShift(ctx, id) {
  const shift = time(ctx.db).shifts.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
  if (!shift) fail(404, ctx.t("shifting.Shift_not_found"));
  return shift;
}

function checkShiftBody(ctx, body) {
  const errors = {};
  const name = String(body.shiftName ?? "").trim();
  if (!name) errors.shiftName = "Shift name is required.";
  else if (name.length > 100) errors.shiftName = "Shift name must be at most 100 characters.";
  if (!HHMM.test(String(body.startTime ?? ""))) errors.startTime = "Start time must be HH:mm.";
  if (!HHMM.test(String(body.endTime ?? ""))) errors.endTime = "End time must be HH:mm.";
  if (body.startTime && body.startTime === body.endTime) errors.endTime = "End time must differ from start time.";
  if (Object.keys(errors).length) fail(422, errors);
  return { shiftName: name, startTime: body.startTime, endTime: body.endTime, description: String(body.description ?? "").trim() };
}

/* Schedules ------------------------------------------------------------------------------------ */

function scheduleRow(db, row) {
  const data = time(db);
  return {
    _id: row._id,
    assigneeId: row.assigneeId,
    assigneeUserType: row.assigneeUserType,
    guard: personRef(db, row.assigneeId),
    site: siteRef(db, row.siteManagementId),
    shiftId: row.shiftId,
    shift: shiftRef(db, row.shiftId),
    fromDate: row.fromDate,
    toDate: row.toDate,
    isCancel: row.isCancel,
    instructions: row.instructions
      .map((id) => data.instructions.find((entry) => entry._id === id && entry.isDeleted === 0))
      .filter(Boolean)
      .map(({ _id, title, description }) => ({ _id, title, description })),
    createdAt: row.createdAt,
  };
}

function scheduleList(ctx, rows) {
  const { query } = ctx;
  const regex = searchOf(query);
  const type = Number(query.assigneeUserType);
  let list = rows.filter((row) => row.isDeleted === 0);
  if (type === 5 || type === 8) list = list.filter((row) => row.assigneeUserType === type);
  if (OBJECT_ID.test(String(query.siteId ?? ""))) list = list.filter((row) => row.siteManagementId === query.siteId);
  if (OBJECT_ID.test(String(query.assigneeId ?? ""))) list = list.filter((row) => row.assigneeId === query.assigneeId);
  if (query.isCancel === "1" || query.isCancel === "2") list = list.filter((row) => row.isCancel === Number(query.isCancel));
  // Like the server: both dates filter the first day only.
  if (YMD.test(String(query.fromDate ?? ""))) list = list.filter((row) => ymd(row.fromDate) >= query.fromDate);
  if (YMD.test(String(query.toDate ?? ""))) list = list.filter((row) => ymd(row.fromDate) <= query.toDate);
  if (regex) {
    list = list.filter((row) => {
      const person = personRef(ctx.db, row.assigneeId);
      return regex.test(person?.name ?? "") || regex.test(person?.email ?? "") || regex.test(siteRef(ctx.db, row.siteManagementId)?.name ?? "");
    });
  }
  const { data, meta } = paging(query, [...list].sort(newest));
  return { message: "scheduling.Scheduling_fetched", data: data.map((row) => scheduleRow(ctx.db, row)), meta };
}

function overlaps(db, assigneeId, from, to, skipId) {
  return time(db).schedules.some(
    (row) => row._id !== skipId && row.assigneeId === assigneeId && row.isDeleted === 0 && row.isCancel === 1 && ymd(row.fromDate) <= to && ymd(row.toDate) >= from,
  );
}

function checkScheduleBody(ctx, body, editing) {
  const errors = {};
  for (const field of editing ? ["siteId", "shiftId", "assigneeId"] : ["siteId", "shiftId", "assigneeId"]) {
    if (!OBJECT_ID.test(String(body[field] ?? ""))) errors[field] = `${field} is required.`;
  }
  if (!YMD.test(String(body.fromDate ?? ""))) errors.fromDate = "fromDate is required.";
  if (!YMD.test(String(body.toDate ?? ""))) errors.toDate = "toDate is required.";
  else if (body.fromDate && body.toDate < body.fromDate) errors.toDate = "toDate must be on or after fromDate.";
  if (!editing && ![5, 8].includes(Number(body.assigneeUserType))) errors.assigneeUserType = "assigneeUserType must be 5 or 8.";
  if (Object.keys(errors).length) fail(422, errors);
  const data = time(ctx.db);
  const companyId = companyOf(ctx.user);
  if (!siteRef(ctx.db, body.siteId) || ctx.db.sites.find((site) => site._id === body.siteId)?.companyId !== companyId) fail(404, "Site not found.");
  const shift = data.shifts.find((entry) => entry._id === body.shiftId && entry.isDeleted === 0 && entry.companyId === companyId);
  if (!shift) fail(404, ctx.t("shifting.Shift_not_found"));
  if (!findPerson(ctx.db, body.assigneeId)) fail(404, "User not found.");
  const instructions = Array.isArray(body.instructions) ? body.instructions.filter((id) => OBJECT_ID.test(String(id))) : [];
  return instructions;
}

/* Attendance days ------------------------------------------------------------------------------ */

function dayRow(db, row, detail = false) {
  const person = personRef(db, row.assigneeId);
  const shift = shiftRef(db, row.shiftId);
  const pending = time(db).manualEntries.filter(
    (entry) => entry.status === 1 && entry.guardId === row.assigneeId && ymd(entry.date) === ymd(row.date),
  );
  return {
    _id: row._id,
    date: row.date,
    status: row.status,
    checkInTiming: row.checkInTiming,
    guard: person,
    site: siteRef(db, row.siteId),
    shifting: shift,
    scheduleId: row.scheduleId,
    attendances: row.attendances,
    selfieReminders: row.selfieReminders,
    dayFinalActionType: row.dayFinalActionType,
    dayFinalActionPenaltyAmount: row.dayFinalActionPenaltyAmount,
    hasManualEntryAction: Boolean(row.manualEntryActionType),
    manualEntryActionType: row.manualEntryActionType ?? null,
    manualEntryPenaltyAmount: row.manualEntryPenaltyAmount ?? null,
    manualEntryAppliedByName: row.manualEntryAppliedByName ?? "",
    effectiveMinutes: row.effectiveMinutes,
    grossMinutes: row.grossMinutes,
    leave: row.leave,
    ...(detail
      ? { pendingManualEntryRequests: pending.map((entry) => ({ ...entry, requestedByName: nameOf(db, entry.requestedBy) })) }
      : { pendingManualEntryRequest: pending[0] ? { ...pending[0], requestedByName: nameOf(db, pending[0].requestedBy) } : null }),
  };
}

function dayRows(ctx) {
  const { query, user } = ctx;
  const site = ownSite(user);
  const type = Number(query.assigneeUserType);
  let rows = time(ctx.db).days.filter((row) => row.companyId === companyOf(user) && row.isDeleted === 0);
  if (site) rows = rows.filter((row) => row.siteId === site);
  else if (OBJECT_ID.test(String(query.siteId ?? ""))) rows = rows.filter((row) => row.siteId === query.siteId);
  if (type === 5 || type === 8) rows = rows.filter((row) => personRef(ctx.db, row.assigneeId)?.userType === type);
  if (OBJECT_ID.test(String(query.assigneeId ?? ""))) rows = rows.filter((row) => row.assigneeId === query.assigneeId);
  if (YMD.test(String(query.fromDate ?? ""))) rows = rows.filter((row) => ymd(row.date) >= query.fromDate);
  if (YMD.test(String(query.toDate ?? ""))) rows = rows.filter((row) => ymd(row.date) <= query.toDate);
  if (query.status === "2" || query.status === "3") rows = rows.filter((row) => row.status === Number(query.status));
  if (query.checkInTiming === "onTime" || query.checkInTiming === "late") {
    rows = rows.filter((row) => row.status === 1 && row.attendances.length > 0 && row.checkInTiming === query.checkInTiming);
  }
  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)) || nameOf(ctx.db, a.assigneeId).localeCompare(nameOf(ctx.db, b.assigneeId)));
}

function findSession(ctx, sessionId) {
  for (const row of time(ctx.db).days) {
    if (row.companyId !== companyOf(ctx.user) || row.isDeleted !== 0) continue;
    const session = row.attendances.find((entry) => entry._id === sessionId);
    if (session) return { row, session };
  }
  return fail(404, ctx.t("attendance.not_found"));
}

/* Approvals, manual entries, selfie requests, peer checks -------------------------------------- */

function approvalRow(db, row) {
  return {
    ...row,
    guard: personRef(db, row.guardId),
    site: siteRef(db, row.siteId),
    siteApprovedByUser: row.siteApprovedBy ? { name: nameOf(db, row.siteApprovedBy) } : null,
    companyApprovedByUser: row.companyApprovedBy ? { name: nameOf(db, row.companyApprovedBy) } : null,
    rejectedByUser: row.rejectedBy ? { name: nameOf(db, row.rejectedBy) } : null,
  };
}

function manualRow(db, row) {
  const schedule = time(db).schedules.find((entry) => entry._id === row.schedulingId);
  const target = row.attendanceId ? time(db).days.flatMap((day) => day.attendances).find((entry) => entry._id === row.attendanceId) : null;
  return {
    ...row,
    guard: personRef(db, row.guardId),
    site: siteRef(db, row.siteManagementId),
    shift: schedule ? shiftRef(db, schedule.shiftId) : null,
    requestedByUser: row.requestedBy ? { name: nameOf(db, row.requestedBy) } : null,
    appliedByUser: row.appliedBy ? { name: nameOf(db, row.appliedBy) } : null,
    rejectedByUser: row.rejectedBy ? { name: nameOf(db, row.rejectedBy) } : null,
    targetAttendance: target ? { checkIn: target.checkIn, checkOut: target.checkOut } : null,
  };
}

function selfieRow(db, row) {
  const schedule = scheduleFor(db, row.guardId, row.siteId, ymd(row.sentAt));
  const { history, ...rest } = row;
  void history;
  return {
    ...rest,
    guard: personRef(db, row.guardId),
    site: siteRef(db, row.siteId),
    shift: schedule ? shiftRef(db, schedule.shiftId) : null,
    requestedByUser: row.requestedBy ? { name: nameOf(db, row.requestedBy) } : null,
  };
}

function peerRow(db, row, withPhoto) {
  const schedule = scheduleFor(db, row.guardId, row.siteId, ymd(row.createdAt));
  return {
    ...row,
    photoUrl: withPhoto ? row.photoUrl : "",
    guard: personRef(db, row.guardId),
    colleague: row.colleagueId ? personRef(db, row.colleagueId) : null,
    assignedColleagues: row.assignedColleagueIds.map((id) => personRef(db, id)).filter(Boolean),
    site: siteRef(db, row.siteId),
    shift: schedule ? shiftRef(db, schedule.shiftId) : null,
  };
}

const LATIN = /[A-Za-z]/;

function checkRevokeReason(ctx) {
  const reason = String(ctx.body.revokeReason ?? "").trim();
  if (!reason) fail(422, { revokeReason: "Revoke reason is required." });
  // The server's validator wants at least one English letter (Backend changes needed).
  if (!LATIN.test(reason)) fail(422, { revokeReason: ctx.t("validation.revoke_reason_latin") });
  if (!["approve", "keep_previous"].includes(String(ctx.body.attendanceAction ?? "approve"))) fail(422, { attendanceAction: "attendanceAction is invalid." });
  return reason;
}

function checkRejection(body, field = "rejectionActionType") {
  const action = Number(body[field]);
  if (![1, 2, 3].includes(action)) fail(422, { [field]: `${field} must be 1, 2 or 3.` });
  if (action === 3 && kwd(body.penaltyAmount) === null) fail(422, { penaltyAmount: "Penalty amount is required." });
  return action;
}

const selfiePerson = (ctx, row) => row.companyId === companyOf(ctx.user) && row.isDeleted === 0 && (!ownSite(ctx.user) || row.siteId === ownSite(ctx.user));

function selfieList(ctx) {
  const { query } = ctx;
  const listType = String(query.listType ?? "missed").toLowerCase();
  let rows = time(ctx.db).selfieRequests.filter((row) => selfiePerson(ctx, row));
  if (listType === "sent") rows = rows.filter((row) => row.status === 2);
  else if (listType === "responded") rows = rows.filter((row) => row.status === 3);
  else if (listType === "review") rows = rows.filter((row) => row.status === 6 && row.actionStatus === 1);
  else if (listType === "resolved") rows = rows.filter((row) => row.status === 7);
  else if (listType === "dayfinal") rows = rows.filter((row) => row.status === 7 && !row.dayFinalRevoked && [1, 2, 3].includes(row.reviewAction));
  else if (listType !== "all") rows = rows.filter((row) => [4, 5, 6].includes(row.status) && row.actionStatus === 1);
  if (OBJECT_ID.test(String(query.siteId ?? ""))) rows = rows.filter((row) => row.siteId === query.siteId);
  if (YMD.test(String(query.fromDate ?? ""))) rows = rows.filter((row) => ymd(row.sentAt) >= query.fromDate);
  if (YMD.test(String(query.toDate ?? ""))) rows = rows.filter((row) => ymd(row.sentAt) <= query.toDate);
  const regex = searchOf(query);
  if (regex) rows = rows.filter((row) => regex.test(nameOf(ctx.db, row.guardId)));
  return rows.sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)));
}

function findSelfie(ctx, id) {
  const row = time(ctx.db).selfieRequests.find((entry) => entry._id === id && selfiePerson(ctx, entry));
  if (!row) fail(404, ctx.t("selfie.not_found"));
  return row;
}

function findPeer(ctx, id) {
  const row = time(ctx.db).peerChecks.find((entry) => entry._id === id && entry.companyId === companyOf(ctx.user));
  if (!row) fail(404, ctx.t("peer.not_found"));
  return row;
}

function checkPeerBody(ctx) {
  const colleagueIds = Array.isArray(ctx.body.colleagueIds) ? ctx.body.colleagueIds.filter((id) => OBJECT_ID.test(String(id))) : [];
  if (colleagueIds.length === 0) fail(422, { colleagueIds: "Choose at least one colleague." });
  const minutes = Number(ctx.body.deadlineMinutes);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 240) fail(422, { deadlineMinutes: "Deadline must be between 5 and 240 minutes." });
  return { colleagueIds, minutes };
}

/* Exports -------------------------------------------------------------------------------------- */

function pdfBytes(text) {
  const safe = text.replace(/[^\x20-\x7e]/g, "?").replace(/[()\\]/g, "").slice(0, 400);
  const stream = `BT /F1 10 Tf 40 800 Td (${safe}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(out.length);
    out += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** Excel answers come as CSV here (the browser saves either). */
function file(name, format, lines) {
  if (![1, 2].includes(format)) fail(422, { exportType: "Export type is required." });
  return { file: { name: `${name}.${format === 2 ? "pdf" : "csv"}`, format, body: format === 2 ? pdfBytes(lines.slice(0, 30).join(" | ")) : Buffer.from(`\ufeff${lines.join("\r\n")}`, "utf8") } };
}

const csv = (values) => values.map((value) => JSON.stringify(String(value ?? ""))).join(",");

/* The practice selfies ------------------------------------------------------------------------- */

const COLOURS = ["#0e7490", "#7c3aed", "#b45309", "#15803d", "#be123c", "#1d4ed8"];

function selfieSvg(name) {
  const colour = COLOURS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLOURS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="${colour}"/><circle cx="120" cy="92" r="44" fill="#fde7d4"/><path d="M40 240c8-56 40-84 80-84s72 28 80 84z" fill="#fde7d4"/><rect x="14" y="14" width="96" height="26" rx="6" fill="#ffffffcc"/><text x="22" y="32" font-family="sans-serif" font-size="14" fill="#111">Practice</text></svg>`;
}

/* The dispatcher for paths with an id and for files -------------------------------------------- */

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

const selfieRoutes = [
  {
    method: "GET",
    pattern: /^\/selfie-reminders\/missed$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, SITE_MANAGEMENT],
    permissions: role("missed_selfie_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, selfieList(ctx));
      return { message: "selfie.list_found", data: data.map((row) => selfieRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    pattern: /^\/selfie-reminders\/missed\/export$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR, SITE_MANAGEMENT],
    permissions: role("missed_selfie_list"),
    handler(ctx) {
      const rows = selfieList(ctx);
      return file("selfie-requests", Number(ctx.query.exportType), [
        "Employee,Site,Sent,Status,Reason",
        ...rows.map((row) => csv([nameOf(ctx.db, row.guardId), siteRef(ctx.db, row.siteId)?.name, row.sentAt, row.status, row.guardReason])),
      ]);
    },
  },
  {
    method: "GET",
    pattern: /^\/selfie-reminders\/checked-in-guards$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("missed_selfie_send"),
    handler(ctx) {
      return { message: "selfie.guards_found", data: checkedIn(ctx.db, companyOf(ctx.user)).map(({ _id, name }) => ({ _id, name })) };
    },
  },
  {
    method: "POST",
    pattern: /^\/selfie-reminders\/send$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("missed_selfie_send"),
    handler(ctx) {
      const { body } = ctx;
      const companyId = companyOf(ctx.user);
      const atWork = checkedIn(ctx.db, companyId);
      const type = Number(body.targetType);
      let people = [];
      if (type === 1) {
        const ids = Array.isArray(body.guardIds) && body.guardIds.length ? body.guardIds : [body.targetId];
        people = atWork.filter((person) => ids.includes(person._id));
      } else if (type === 3 || type === 4) {
        const sites = type === 3 ? [body.targetId] : Array.isArray(body.siteIds) ? body.siteIds : [];
        if (sites.length === 0 || sites.some((id) => !OBJECT_ID.test(String(id)))) fail(422, { siteIds: "Choose a site." });
        people = sites.flatMap((siteId) => checkedIn(ctx.db, companyId, siteId));
      } else fail(422, { targetType: "targetType is invalid." });
      if (people.length === 0) fail(400, "No checked-in employee to send to.");
      const sentAt = new Date().toISOString();
      for (const person of people) {
        const day = time(ctx.db).days.find((row) => row.assigneeId === person._id && ymd(row.date) === today());
        time(ctx.db).selfieRequests.push({
          _id: newId(),
          companyId,
          guardId: person._id,
          siteId: day?.siteId ?? null,
          status: 2,
          actionStatus: 1,
          siteStatus: 1,
          companyStatus: 1,
          source: 2,
          requestedBy: ctx.user._id,
          sentAt,
          deadlineAt: new Date(Date.now() + 10 * 60_000).toISOString(),
          selfieImageUrl: "",
          guardReason: "",
          reviewDecision: null,
          reviewAction: null,
          reviewNotes: "",
          siteReviewNotes: "",
          isDayFinalAttendanceAction: false,
          dayFinalRevoked: false,
          isDeleted: 0,
          history: [],
        });
      }
      return { message: "selfie.reminder_sent", values: { count: people.length } };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/selfie-reminders/${ID}/review$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("missed_selfie_list"),
    handler(ctx) {
      const row = findSelfie(ctx, ctx.params.id);
      const open = row.companyStatus === 1 && (row.status === 6 || [2, 3, 4].includes(row.siteStatus));
      if (!open) fail(400, ctx.t("approval.Already_decided"));
      const decision = Number(ctx.body.decision);
      if (![1, 2].includes(decision)) fail(422, { decision: "decision must be 1 or 2." });
      const notes = String(ctx.body.reviewNotes ?? "").trim();
      if (!notes) fail(422, { reviewNotes: "Review notes are required." });
      const action = decision === 2 ? checkRejection(ctx.body, "reviewAction") : null;
      Object.assign(row, {
        status: 7,
        actionStatus: 2,
        companyStatus: decision === 2 ? 3 : 2,
        reviewDecision: decision,
        reviewAction: action,
        reviewNotes: notes,
        isDayFinalAttendanceAction: decision === 2,
        penaltyAmount: action === 3 ? kwd(ctx.body.penaltyAmount) : null,
      });
      row.history.push({ _id: newId(), eventType: decision, newReviewAction: action, newPenaltyAmount: action === 3 ? kwd(ctx.body.penaltyAmount) : null, remark: notes, performedByName: ctx.user.name, performedAt: new Date().toISOString() });
      return { message: "selfie.reviewed" };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/selfie-reminders/${ID}/revoke$`),
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const row = findSelfie(ctx, ctx.params.id);
      const reason = checkRevokeReason(ctx);
      if (row.dayFinalRevoked || !row.isDayFinalAttendanceAction) fail(400, ctx.t("approval.Already_decided"));
      row.dayFinalRevoked = true;
      row.history.push({ _id: newId(), eventType: 6, newReviewAction: null, newPenaltyAmount: null, remark: reason, performedByName: ctx.user.name, performedAt: new Date().toISOString() });
      return { message: "selfie.revoked" };
    },
  },
  {
    method: "GET",
    pattern: new RegExp(`^/selfie-reminders/${ID}/action-history$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("missed_selfie_list"),
    handler(ctx) {
      const row = findSelfie(ctx, ctx.params.id);
      return { message: "selfie.history_found", data: { history: [...row.history].reverse() } };
    },
  },
];

const PEER_ASSIGNERS = [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR];

const peerRoutes = [
  {
    method: "GET",
    pattern: /^\/peer-verifications\/sites$/,
    auth: PEER_ASSIGNERS,
    permissions: role("peer_verification_add"),
    handler(ctx) {
      const companyId = companyOf(ctx.user);
      const sites = (ctx.db.sites ?? []).filter((site) => site.companyId === companyId && site.isDeleted === 0 && site.isActive === 1);
      return { message: "peer.sites_found", data: sites.map(({ _id, name }) => ({ _id, name })) };
    },
  },
  {
    method: "GET",
    pattern: /^\/peer-verifications\/checked-in-guards$/,
    auth: PEER_ASSIGNERS,
    permissions: role("peer_verification_add"),
    handler(ctx) {
      const siteId = requireId(ctx.query.siteId, { siteId: "siteId is required." });
      return { message: "peer.guards_found", data: checkedIn(ctx.db, companyOf(ctx.user), siteId).map(({ _id, name }) => ({ _id, name })) };
    },
  },
  {
    method: "GET",
    pattern: /^\/peer-verifications\/colleagues$/,
    auth: PEER_ASSIGNERS,
    permissions: role("peer_verification_add", "peer_verification_update"),
    anyPermission: true,
    handler(ctx) {
      const guardId = requireId(ctx.query.guardId, { guardId: "guardId is required." });
      let siteId = String(ctx.query.siteId ?? "");
      if (OBJECT_ID.test(String(ctx.query.peerVerificationId ?? ""))) siteId = findPeer(ctx, ctx.query.peerVerificationId).siteId;
      const colleagues = checkedIn(ctx.db, companyOf(ctx.user), OBJECT_ID.test(siteId) ? siteId : null).filter((person) => person._id !== guardId);
      return { message: "peer.colleagues_found", data: { colleagues: colleagues.map(({ _id, name }) => ({ _id, name })) } };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/peer-verifications/${ID}/close$`),
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("peer_verification_close"),
    handler(ctx) {
      const row = findPeer(ctx, ctx.params.id);
      if (![0, 2].includes(row.status)) fail(400, ctx.t("peer.Cannot_close"));
      Object.assign(row, { status: 3, reviewNote: String(ctx.body.reviewNote ?? "").trim() });
      return { message: "peer.closed" };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/peer-verifications/${ID}/reassign$`),
    auth: PEER_ASSIGNERS,
    permissions: role("peer_verification_update"),
    handler(ctx) {
      const row = findPeer(ctx, ctx.params.id);
      if (![0, 2].includes(row.status)) fail(400, ctx.t("peer.Cannot_close"));
      const { colleagueIds, minutes } = checkPeerBody(ctx);
      const createdAt = new Date().toISOString();
      Object.assign(row, { status: 3 });
      time(ctx.db).peerChecks.push({
        ...row,
        _id: newId(),
        status: 0,
        failureReason: null,
        colleagueId: null,
        assignedColleagueIds: colleagueIds,
        photoUrl: "",
        submitNote: "",
        location: null,
        capturedAt: null,
        reviewNote: "",
        deadlineAt: new Date(Date.now() + minutes * 60_000).toISOString(),
        assignedBy: { _id: ctx.user._id, name: ctx.user.name, userType: ctx.user.userType },
        createdAt,
      });
      return { message: "peer.reassigned" };
    },
  },
];

const fileRoutes = [
  {
    method: "GET",
    pattern: /^\/attendance\/daily-attendance\/export-list$/,
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_list"),
    handler(ctx) {
      const rows = dayRows(ctx);
      return file("attendance", Number(ctx.query.exportType), [
        "Date,Name,Site,Shift,Check in,Check out,Status",
        ...rows.map((row) => {
          const first = row.attendances[0];
          return csv([ymd(row.date), nameOf(ctx.db, row.assigneeId), siteRef(ctx.db, row.siteId)?.name, shiftRef(ctx.db, row.shiftId)?.shiftName, first?.checkIn, first?.checkOut, row.status]);
        }),
      ]);
    },
  },
];

/* Routes --------------------------------------------------------------------------------------- */

const routes = [
  { prefix: "/selfie-reminders/", handler: dynamic(selfieRoutes) },
  { prefix: "/peer-verifications/", handler: dynamic(peerRoutes) },
  { prefix: "/attendance/daily-attendance/export-list", handler: dynamic(fileRoutes) },
  {
    prefix: "/__s3/c3-selfies/",
    handler({ res, url }) {
      const name = url.pathname.slice("/__s3/c3-selfies/".length).replace(/\.svg$/, "");
      if (!/^[\w-]{1,40}$/.test(name)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const body = Buffer.from(selfieSvg(name), "utf8");
      res.writeHead(200, { "Content-Type": "image/svg+xml", "Content-Length": body.length, "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" });
      res.end(body);
    },
  },

  /* Shifts ------------------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/shifting/shift-list",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("shifting_list"),
    handler(ctx) {
      const { query, user } = ctx;
      let rows = time(ctx.db).shifts.filter((row) => row.companyId === companyOf(user) && row.isDeleted === 0);
      if (ownSite(user)) rows = rows.filter((row) => row.siteManagementId === ownSite(user));
      else if (OBJECT_ID.test(String(query.siteId ?? ""))) rows = rows.filter((row) => row.siteManagementId === query.siteId);
      if (query.isActive === "1" || query.isActive === "2") rows = rows.filter((row) => row.isActive === Number(query.isActive));
      const regex = searchOf(query);
      if (regex) rows = rows.filter((row) => regex.test(row.shiftName));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "shifting.Shift_fetched", data: data.map((row) => shiftRow(ctx.db, row)), meta };
    },
  },
  {
    method: "POST",
    path: "/shifting/add-shifting",
    auth: COMPANY_SIDE,
    permissions: role("shifting_list", "shifting_add"),
    handler(ctx) {
      const fields = checkShiftBody(ctx, ctx.body);
      const siteId = requireId(ctx.body.siteId, { siteId: "siteId is required." });
      const companyId = companyOf(ctx.user);
      if (ctx.db.sites.find((site) => site._id === siteId)?.companyId !== companyId) fail(404, "Site not found.");
      time(ctx.db).shifts.push({ _id: newId(), companyId, siteManagementId: siteId, ...fields, isActive: 1, isDeleted: 0, createdAt: new Date().toISOString() });
      return { message: "shifting.Shift_added_successfully" };
    },
  },
  {
    method: "PUT",
    path: "/shifting/update-shifting",
    auth: COMPANY_SIDE,
    permissions: role("shifting_list", "shifting_update"),
    handler(ctx) {
      const shift = findShift(ctx, requireId(ctx.body.shiftingId, { shiftingId: "shiftingId is required." }));
      Object.assign(shift, checkShiftBody(ctx, ctx.body));
      return { message: "shifting.Shift_updated_successfully" };
    },
  },
  {
    method: "PATCH",
    path: "/shifting/shifting-status",
    auth: COMPANY_SIDE,
    permissions: role("shifting_list", "shifting_update"),
    handler(ctx) {
      const shift = findShift(ctx, requireId(ctx.query.shiftingId, "shiftingId is required."));
      shift.isActive = shift.isActive === 1 ? 2 : 1;
      return { message: "shifting.Shift_updated_successfully" };
    },
  },
  {
    method: "DELETE",
    path: "/shifting/delete-shifting",
    auth: COMPANY_SIDE,
    permissions: role("shifting_list", "shifting_delete"),
    handler(ctx) {
      const shift = findShift(ctx, requireId(ctx.query.shiftingId, "shiftingId is required."));
      const used = time(ctx.db).schedules.some((row) => row.shiftId === shift._id && row.isDeleted === 0 && row.isCancel === 1 && ymd(row.toDate) >= today());
      if (used) fail(400, ctx.t("shifting.Shift_in_use"));
      shift.isDeleted = 1;
      return { message: "shifting.Shift_deleted_successfully" };
    },
  },

  /* Instructions ------------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/instruction/get-instruction",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("instruction_list"),
    handler(ctx) {
      const { query, user } = ctx;
      let rows = time(ctx.db).instructions.filter((row) => row.companyId === companyOf(user) && row.isDeleted === 0);
      if (ownSite(user)) rows = rows.filter((row) => row.site === ownSite(user));
      else if (OBJECT_ID.test(String(query.siteId ?? ""))) rows = rows.filter((row) => row.site === query.siteId);
      const regex = searchOf(query);
      if (regex) rows = rows.filter((row) => regex.test(row.title));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "instruction.Instruction_fetched", data: data.map((row) => ({ ...row, site: siteRef(ctx.db, row.site) })), meta };
    },
  },
  {
    method: "POST",
    path: "/instruction/create-instruction",
    auth: COMPANY_SIDE,
    permissions: role("instruction_list", "instruction_add"),
    handler(ctx) {
      const siteId = requireId(ctx.body.site, { site: "site is required." });
      const title = String(ctx.body.title ?? "").trim();
      const description = String(ctx.body.description ?? "");
      if (!title) fail(422, { title: "Title is required." });
      if (description.replace(/<[^>]*>/g, "").trim().length < 3) fail(422, { description: "Description is required." });
      const data = time(ctx.db);
      const companyId = companyOf(ctx.user);
      if (data.instructions.some((row) => row.isDeleted === 0 && row.site === siteId && row.title.toLowerCase() === title.toLowerCase())) {
        fail(400, ctx.t("instruction.Title_already_exists"));
      }
      // Like the server: the site is not checked against the company (Backend changes needed).
      data.instructions.push({ _id: newId(), companyId, site: siteId, title, description, createdBy: ctx.user._id, isDeleted: 0, createdAt: new Date().toISOString() });
      return { message: "instruction.Instruction_created" };
    },
  },
  {
    method: "PUT",
    path: "/instruction/update-instruction",
    auth: COMPANY_SIDE,
    permissions: role("instruction_list", "instruction_update"),
    handler(ctx) {
      const id = requireId(ctx.body._id, { _id: "_id is required." });
      // The server looks the row up by `company: user._id`, so staff accounts never find it (Backend changes needed).
      const row = time(ctx.db).instructions.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === ctx.user._id);
      if (!row) fail(404, ctx.t("instruction.Instruction_not_found"));
      const title = String(ctx.body.title ?? "").trim();
      if (!title) fail(422, { title: "Title is required." });
      Object.assign(row, { title, description: String(ctx.body.description ?? ""), site: OBJECT_ID.test(String(ctx.body.site ?? "")) ? ctx.body.site : row.site });
      return { message: "instruction.Instruction_updated" };
    },
  },
  {
    method: "DELETE",
    path: "/instruction/delete-instruction",
    auth: COMPANY_SIDE,
    permissions: role("instruction_list", "instruction_delete"),
    handler(ctx) {
      const id = requireId(ctx.query.instructionId, "instructionId is required.");
      const row = time(ctx.db).instructions.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === ctx.user._id);
      if (!row) fail(404, ctx.t("instruction.Instruction_not_found"));
      row.isDeleted = 1;
      return { message: "instruction.Instruction_deleted" };
    },
  },

  /* Scheduling --------------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/scheduling/scheduling-list",
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("scheduling_list"),
    handler(ctx) {
      return scheduleList(ctx, time(ctx.db).schedules.filter((row) => row.companyId === companyOf(ctx.user)));
    },
  },
  {
    method: "GET",
    path: "/scheduling/assigned-schedules",
    auth: [UserType.GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR],
    handler(ctx) {
      const { user } = ctx;
      const rows = time(ctx.db).schedules.filter((row) =>
        user.userType === SITE_MANAGEMENT ? row.siteManagementId === user._id && row.isCancel === 1 : row.assigneeId === user._id,
      );
      return scheduleList({ ...ctx, query: { ...ctx.query, siteId: undefined, isCancel: undefined } }, rows);
    },
  },
  {
    method: "POST",
    path: "/scheduling/add-scheduling",
    auth: COMPANY_SIDE,
    permissions: role("scheduling_list", "scheduling_add"),
    handler(ctx) {
      const { body } = ctx;
      const instructions = checkScheduleBody(ctx, body, false);
      if (body.fromDate < today()) fail(422, { fromDate: "The first day cannot be in the past." });
      // The server answers a clash with 404 (Backend changes needed).
      if (overlaps(ctx.db, body.assigneeId, body.fromDate, body.toDate)) fail(404, ctx.t("scheduling.Conflict_guard_shift"));
      time(ctx.db).schedules.push({
        _id: newId(),
        companyId: companyOf(ctx.user),
        assigneeId: body.assigneeId,
        assigneeUserType: Number(body.assigneeUserType),
        siteManagementId: body.siteId,
        shiftId: body.shiftId,
        fromDate: dayStart(body.fromDate),
        toDate: dayStart(body.toDate),
        isCancel: 1,
        instructions,
        isDeleted: 0,
        createdAt: new Date().toISOString(),
      });
      return { message: "scheduling.Scheduling_added" };
    },
  },
  {
    method: "PUT",
    path: "/scheduling/update-scheduling",
    auth: COMPANY_SIDE,
    permissions: role("scheduling_list", "scheduling_update"),
    handler(ctx) {
      const { body } = ctx;
      const id = requireId(body.schedulingId, { schedulingId: "schedulingId is required." });
      const row = time(ctx.db).schedules.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("scheduling.Scheduling_not_found"));
      const instructions = checkScheduleBody(ctx, body, true);
      const running = ymd(row.fromDate) <= today();
      if (running) {
        const fixed = body.assigneeId !== row.assigneeId || body.siteId !== row.siteManagementId || body.shiftId !== row.shiftId || body.fromDate !== ymd(row.fromDate);
        if (fixed) fail(400, ctx.t("scheduling.Cannot_update_running_scheduling"));
        if (body.toDate < today()) fail(422, { toDate: "The last day cannot be in the past." });
      } else if (body.fromDate < today()) fail(422, { fromDate: "The first day cannot be in the past." });
      if (overlaps(ctx.db, body.assigneeId, body.fromDate, body.toDate, row._id)) fail(404, ctx.t("scheduling.Conflict_guard_shift"));
      Object.assign(row, {
        assigneeId: body.assigneeId,
        siteManagementId: body.siteId,
        shiftId: body.shiftId,
        fromDate: dayStart(body.fromDate),
        toDate: dayStart(body.toDate),
        instructions,
      });
      return { message: "scheduling.Scheduling_updated" };
    },
  },
  {
    method: "PATCH",
    path: "/scheduling/cancel-scheduling",
    auth: COMPANY_SIDE,
    permissions: role("scheduling_list", "scheduling_update"),
    handler(ctx) {
      const id = requireId(ctx.query.schedulingId, "schedulingId is required.");
      const row = time(ctx.db).schedules.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("scheduling.Scheduling_not_found"));
      row.isCancel = 2;
      return { message: "scheduling.Scheduling_cancelled" };
    },
  },
  {
    method: "DELETE",
    path: "/scheduling/delete-scheduling",
    auth: COMPANY_SIDE,
    permissions: role("scheduling_list", "scheduling_delete"),
    handler(ctx) {
      const id = requireId(ctx.query.schedulingId, "schedulingId is required.");
      const row = time(ctx.db).schedules.find((entry) => entry._id === id && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("scheduling.Scheduling_not_found"));
      if (ymd(row.fromDate) <= today()) fail(400, ctx.t("scheduling.Cannot_delete_started_scheduling"));
      row.isDeleted = 1;
      return { message: "scheduling.Scheduling_deleted" };
    },
  },
  {
    method: "POST",
    path: "/scheduling/change-period",
    auth: COMPANY_SIDE,
    permissions: role("scheduling_list", "scheduling_update"),
    handler(ctx) {
      const { body } = ctx;
      const ids = Array.isArray(body.assigneeIds) ? body.assigneeIds.filter((id) => OBJECT_ID.test(String(id))) : [];
      if (ids.length === 0) fail(422, { assigneeIds: "Choose at least one person." });
      const siteId = requireId(body.siteId, { siteId: "siteId is required." });
      if (!YMD.test(String(body.fromDate ?? "")) || !YMD.test(String(body.toDate ?? "")) || body.toDate < body.fromDate) fail(422, { toDate: "Dates are invalid." });
      if (!HHMM.test(String(body.startTime ?? "")) || !HHMM.test(String(body.endTime ?? ""))) fail(422, { startTime: "Times are invalid." });
      const data = time(ctx.db);
      const companyId = companyOf(ctx.user);
      const results = ids.map((assigneeId) => {
        if (body.fromDate < today()) return { assigneeId, success: false, error: "scheduling.Cannot_change_past_period" };
        const matches = data.schedules.filter(
          (row) => row.assigneeId === assigneeId && row.siteManagementId === siteId && row.isDeleted === 0 && row.isCancel === 1 && ymd(row.fromDate) <= body.toDate && ymd(row.toDate) >= body.fromDate,
        );
        if (matches.length === 0) return { assigneeId, success: false, error: "scheduling.No_schedule_to_change" };
        if (matches.length > 1) return { assigneeId, success: false, error: "scheduling.Multiple_schedules_overlap_period" };
        const row = matches[0];
        const current = data.shifts.find((entry) => entry._id === row.shiftId);
        if (current?.startTime === body.startTime && current?.endTime === body.endTime) return { assigneeId, success: false, error: "scheduling.Same_shift_already_exists_for_period" };
        let shift = data.shifts.find((entry) => entry.siteManagementId === siteId && entry.isDeleted === 0 && entry.startTime === body.startTime && entry.endTime === body.endTime);
        if (!shift) {
          shift = { _id: newId(), companyId, siteManagementId: siteId, shiftName: body.shiftName || `${body.startTime}–${body.endTime}`, startTime: body.startTime, endTime: body.endTime, description: "", isActive: 1, isDeleted: 0, createdAt: new Date().toISOString() };
          data.shifts.push(shift);
        }
        // The period becomes its own schedule; the days around it keep the old shift.
        const before = ymd(row.fromDate) < body.fromDate;
        const after = ymd(row.toDate) > body.toDate;
        const base = { ...row, createdAt: new Date().toISOString() };
        if (after) data.schedules.push({ ...base, _id: newId(), fromDate: dayStart(new Date(Date.parse(`${body.toDate}T00:00:00Z`) + DAY).toISOString().slice(0, 10)) });
        if (before) {
          data.schedules.push({ ...base, _id: newId(), shiftId: shift._id, fromDate: dayStart(body.fromDate), toDate: dayStart(body.toDate) });
          row.toDate = dayStart(new Date(Date.parse(`${body.fromDate}T00:00:00Z`) - DAY).toISOString().slice(0, 10));
        } else {
          Object.assign(row, { shiftId: shift._id, toDate: after ? dayStart(body.toDate) : row.toDate });
        }
        return { assigneeId, success: true };
      });
      const successCount = results.filter((row) => row.success).length;
      return { message: "scheduling.change_period_done", data: { results, successCount, total: results.length } };
    },
  },
  {
    method: "GET",
    path: "/scheduling/employee-availability",
    auth: COMPANY_SIDE,
    permissions: role("employee_availability_list"),
    handler(ctx) {
      const { query, user } = ctx;
      const companyId = companyOf(user);
      const shellRows = ctx.db.companyShell?.availability?.[companyId] ?? [];
      const type = Number(query.assigneeUserType) === 8 ? 8 : 5;
      // Employees: batch C1's rows. Site supervisors: worked out from the schedules.
      let rows =
        type === 5
          ? shellRows
          : allPeople(ctx.db)
              .filter((person) => person.userType === 8 && person.companyId === companyId && person.isDeleted === 0)
              .map((person) => {
                const schedule = time(ctx.db).schedules
                  .filter((row) => row.assigneeId === person._id && row.isDeleted === 0 && row.isCancel === 1 && ymd(row.toDate) >= today())
                  .sort((a, b) => String(a.fromDate).localeCompare(String(b.fromDate)))[0];
                if (!schedule) return { guardId: person._id, guardName: person.name, siteId: null, siteName: "", scheduleFrom: null, scheduleTo: null, daysLeft: null, status: "free" };
                const daysLeft = Math.round((Date.parse(`${ymd(schedule.toDate)}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / DAY);
                return {
                  guardId: person._id,
                  guardName: person.name,
                  siteId: schedule.siteManagementId,
                  siteName: siteRef(ctx.db, schedule.siteManagementId)?.name ?? "",
                  scheduleFrom: schedule.fromDate,
                  scheduleTo: schedule.toDate,
                  daysLeft,
                  status: ymd(schedule.fromDate) > today() ? "upcoming" : "expiring",
                };
              });
      const daysLeft = String(query.daysLeft ?? "");
      if (daysLeft === "free") rows = rows.filter((row) => row.status === "free");
      else if (/^\d+$/.test(daysLeft)) rows = rows.filter((row) => row.status !== "free" && row.daysLeft !== null && row.daysLeft <= Number(daysLeft));
      const search = String(query.search ?? "").trim().toLowerCase();
      if (search) rows = rows.filter((row) => row.guardName.toLowerCase().includes(search) || row.siteName.toLowerCase().includes(search));
      return { message: "scheduling.availability_fetched", ...paging(query, rows) };
    },
  },

  /* Daily attendance --------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/attendance/daily-attendance/list",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_list"),
    handler(ctx) {
      const { data, meta } = paging(ctx.query, dayRows(ctx));
      return { message: "attendance.list_found", data: data.map((row) => dayRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/attendance/daily-attendance/get-one",
    // No permission check and no site scope on the server (Backend changes needed).
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, UserType.GUARD],
    handler(ctx) {
      const row = time(ctx.db).days.find((entry) => entry._id === ctx.query.attendanceId && entry.isDeleted === 0 && entry.companyId === companyOf(ctx.user));
      if (!row) fail(400, ctx.t("attendance.not_found"));
      return { message: "attendance.found", data: dayRow(ctx.db, row, true) };
    },
  },
  {
    method: "POST",
    path: "/attendance/manual/update",
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("attendance_upsert_manual"),
    handler(ctx) {
      const { body } = ctx;
      const type = Number(body.type);
      if (![1, 2].includes(type)) fail(422, { type: "type must be 1 or 2." });
      if (!YMD.test(String(body.date ?? ""))) fail(422, { date: "date is required." });
      if (!HHMM.test(String(body.time ?? ""))) fail(422, { time: "time must be HH:mm." });
      const { row, session } = findSession(ctx, requireId(body.attendanceId, { attendanceId: "attendanceId is required." }));
      if (ymd(row.date) === today()) fail(400, ctx.t("attendance.Cannot_change_today"));
      const value = at(body.date, body.time);
      if (type === 1) Object.assign(session, { checkIn: value, manualCheckIn: true });
      else {
        // An overnight check-out falls on the next day.
        const out = session.checkIn && Date.parse(value) <= Date.parse(session.checkIn) ? new Date(Date.parse(value) + DAY).toISOString() : value;
        Object.assign(session, { checkOut: out, manualCheckOut: true, autoCheckedOut: false });
      }
      return { message: "attendance.updated" };
    },
  },
  {
    method: "POST",
    path: "/attendance/manual/create",
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("attendance_upsert_manual"),
    handler(ctx) {
      const { body } = ctx;
      const guardId = requireId(body.guardId, { guardId: "guardId is required." });
      const schedulingId = requireId(body.schedulingId, { schedulingId: "schedulingId is required." });
      if (!YMD.test(String(body.date ?? ""))) fail(422, { date: "date is required." });
      const action = Number(body.actionType);
      if (![1, 2, 3, 4, 5].includes(action)) fail(422, { actionType: "actionType is invalid." });
      if (!String(body.reason ?? "").trim()) fail(422, { reason: "Reason is required." });
      const schedule = time(ctx.db).schedules.find((row) => row._id === schedulingId && row.companyId === companyOf(ctx.user));
      if (!schedule) fail(404, ctx.t("scheduling.Scheduling_not_found"));
      // A company entry is applied at once.
      const day = time(ctx.db).days.find((row) => row.assigneeId === guardId && ymd(row.date) === body.date);
      if (day && [1, 2, 3].includes(action)) {
        Object.assign(day, {
          manualEntryActionType: action,
          manualEntryPenaltyAmount: action === 1 ? kwd(body.penaltyAmount) : null,
          manualEntryAppliedByName: ctx.user.name,
          dayFinalActionType: action === 1 ? 3 : action === 2 ? 2 : 1,
          dayFinalActionPenaltyAmount: action === 1 ? kwd(body.penaltyAmount) : null,
        });
      }
      time(ctx.db).manualEntries.push({
        _id: newId(),
        companyId: companyOf(ctx.user),
        guardId,
        siteManagementId: schedule.siteManagementId,
        schedulingId,
        date: dayStart(body.date),
        actionType: action,
        checkInTime: body.checkInTime ?? null,
        checkOutTime: body.checkOutTime ?? null,
        penaltyAmount: action === 1 ? kwd(body.penaltyAmount) : null,
        appliedActionType: action <= 3 ? action : null,
        appliedCheckInTime: body.checkInTime ?? null,
        appliedCheckOutTime: body.checkOutTime ?? null,
        appliedPenaltyAmount: action === 1 ? kwd(body.penaltyAmount) : null,
        reason: String(body.reason).trim(),
        status: 2,
        source: 2,
        requestedBy: ctx.user._id,
        requestedByUserType: ctx.user.userType,
        appliedBy: ctx.user._id,
        rejectedBy: null,
        rejectionReason: "",
        attendanceId: body.attendanceId ?? null,
        isDayFinalAttendanceAction: action <= 3,
        hasPreviousDayFinalAction: false,
        createdAt: new Date().toISOString(),
      });
      return { message: "attendance.manual_created" };
    },
  },
  {
    method: "DELETE",
    path: "/attendance/delete_attendance",
    auth: [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR],
    permissions: role("attendance_delete"),
    handler(ctx) {
      const { row, session } = findSession(ctx, requireId(ctx.query._id, "_id is required."));
      // The server has no "not today" rule here; the page keeps the old portal's (Backend changes needed).
      row.attendances = row.attendances.filter((entry) => entry !== session);
      return { message: "attendance.deleted" };
    },
  },

  /* Attendance approvals ----------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/attendance/approval/list",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_approval_list"),
    handler(ctx) {
      const { query, user } = ctx;
      let rows = time(ctx.db).approvals.filter((row) => row.companyId === companyOf(user) && (!ownSite(user) || row.siteId === ownSite(user)));
      const type = Number(query.assigneeUserType);
      if (type === 5 || type === 8) rows = rows.filter((row) => personRef(ctx.db, row.guardId)?.userType === type);
      if (["1", "2", "3"].includes(String(query.status))) rows = rows.filter((row) => row.companyStatus === Number(query.status));
      if (query.siteStatus === "4") rows = rows.filter((row) => row.siteStatus === 4);
      if (query.type === "1" || query.type === "2") rows = rows.filter((row) => row.type === Number(query.type));
      if (YMD.test(String(query.fromDate ?? ""))) rows = rows.filter((row) => ymd(row.scheduledTime) >= query.fromDate);
      if (YMD.test(String(query.toDate ?? ""))) rows = rows.filter((row) => ymd(row.scheduledTime) <= query.toDate);
      const regex = searchOf(query);
      if (regex) rows = rows.filter((row) => regex.test(nameOf(ctx.db, row.guardId)));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "approval.list_found", data: data.map((row) => approvalRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/attendance/approval/detail",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_approval_list"),
    handler(ctx) {
      const row = time(ctx.db).approvals.find(
        (entry) => entry._id === ctx.query.approvalRequestId && entry.companyId === companyOf(ctx.user) && (!ownSite(ctx.user) || entry.siteId === ownSite(ctx.user)),
      );
      if (!row) fail(400, ctx.t("approval.not_found"));
      return { message: "approval.found", data: approvalRow(ctx.db, row) };
    },
  },
  {
    method: "POST",
    path: "/attendance/approval/approve",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_approval_list", "attendance_approval_add"),
    handler(ctx) {
      const row = time(ctx.db).approvals.find((entry) => entry._id === ctx.body.approvalRequestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("approval.not_found"));
      if (row.companyStatus !== 1 || ![2, 3, 4].includes(row.siteStatus)) fail(400, ctx.t("approval.Already_decided"));
      Object.assign(row, { companyStatus: 2, companyApprovedBy: ctx.user._id });
      return { message: "approval.approved" };
    },
  },
  {
    method: "POST",
    path: "/attendance/approval/reject",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("attendance_approval_list", "attendance_approval_add"),
    handler(ctx) {
      const row = time(ctx.db).approvals.find((entry) => entry._id === ctx.body.approvalRequestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("approval.not_found"));
      if (row.companyStatus !== 1 || ![2, 3, 4].includes(row.siteStatus)) fail(400, ctx.t("approval.Already_decided"));
      const reason = String(ctx.body.rejectionReason ?? "").trim();
      if (!reason) fail(422, { rejectionReason: "Rejection reason is required." });
      const action = checkRejection(ctx.body);
      Object.assign(row, {
        companyStatus: 3,
        rejectionReason: reason,
        rejectionActionType: action,
        penaltyAmount: action === 3 ? kwd(ctx.body.penaltyAmount) : null,
        isDayFinalAttendanceAction: true,
        rejectedBy: ctx.user._id,
      });
      return { message: "approval.rejected" };
    },
  },
  {
    method: "POST",
    path: "/attendance/approval/revoke-penalty",
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const row = time(ctx.db).approvals.find((entry) => entry._id === ctx.body.approvalRequestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("approval.not_found"));
      checkRevokeReason(ctx);
      if (row.penaltyRevoked || !row.isDayFinalAttendanceAction || row.companyStatus !== 3) fail(400, ctx.t("approval.Already_decided"));
      Object.assign(row, { penaltyRevoked: true, isDayFinalAttendanceAction: false });
      return { message: "approval.revoked" };
    },
  },

  /* Manual entry requests ---------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/attendance/manual/list",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, UserType.GUARD],
    permissions: role("manual_entry_list"),
    handler(ctx) {
      const { query, user } = ctx;
      let rows = time(ctx.db).manualEntries.filter((row) => row.companyId === companyOf(user) && (!ownSite(user) || row.siteManagementId === ownSite(user)));
      const type = Number(query.assigneeUserType);
      if (type === 5 || type === 8) rows = rows.filter((row) => personRef(ctx.db, row.guardId)?.userType === type);
      if (/^[1-6]$/.test(String(query.status ?? ""))) rows = rows.filter((row) => row.status === Number(query.status));
      if (OBJECT_ID.test(String(query.siteManagementId ?? ""))) rows = rows.filter((row) => row.siteManagementId === query.siteManagementId);
      if (YMD.test(String(query.fromDate ?? ""))) rows = rows.filter((row) => ymd(row.date) >= query.fromDate);
      if (YMD.test(String(query.toDate ?? ""))) rows = rows.filter((row) => ymd(row.date) <= query.toDate);
      const regex = searchOf(query);
      if (regex) rows = rows.filter((row) => regex.test(nameOf(ctx.db, row.guardId)));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "manual.list_found", data: data.map((row) => manualRow(ctx.db, row)), meta };
    },
  },
  {
    method: "GET",
    path: "/attendance/manual/detail",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR, UserType.GUARD],
    permissions: role("manual_entry_list"),
    handler(ctx) {
      const row = time(ctx.db).manualEntries.find(
        (entry) => entry._id === ctx.query.id && entry.companyId === companyOf(ctx.user) && (!ownSite(ctx.user) || entry.siteManagementId === ownSite(ctx.user)),
      );
      if (!row) fail(400, ctx.t("manual.not_found"));
      return { message: "manual.found", data: manualRow(ctx.db, row) };
    },
  },
  {
    method: "POST",
    path: "/attendance/manual/approve",
    auth: COMPANY_SIDE,
    permissions: role("manual_entry_add"),
    handler(ctx) {
      const { body } = ctx;
      const row = time(ctx.db).manualEntries.find((entry) => entry._id === body.requestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("manual.not_found"));
      if (row.status !== 1) fail(400, ctx.t("approval.Already_decided"));
      const simple = row.actionType === 4 || row.actionType === 5;
      const action = simple ? row.actionType : Number(body.appliedActionType);
      if (!simple && ![1, 2, 3].includes(action)) fail(422, { appliedActionType: "appliedActionType is invalid." });
      if (action === 1 && kwd(body.appliedPenaltyAmount) === null) fail(422, { appliedPenaltyAmount: "Penalty amount is required." });
      Object.assign(row, {
        status: 2,
        appliedActionType: simple ? null : action,
        appliedCheckInTime: simple ? row.checkInTime : (body.appliedCheckInTime ?? null),
        appliedCheckOutTime: simple ? row.checkOutTime : (body.appliedCheckOutTime ?? null),
        appliedPenaltyAmount: action === 1 ? kwd(body.appliedPenaltyAmount) : null,
        appliedBy: ctx.user._id,
        isDayFinalAttendanceAction: !simple,
      });
      return { message: "manual.approved" };
    },
  },
  {
    method: "POST",
    path: "/attendance/manual/reject",
    auth: COMPANY_SIDE,
    permissions: role("manual_entry_add"),
    handler(ctx) {
      const row = time(ctx.db).manualEntries.find((entry) => entry._id === ctx.body.requestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("manual.not_found"));
      if (row.status !== 1) fail(400, ctx.t("approval.Already_decided"));
      const reason = String(ctx.body.rejectionReason ?? "").trim();
      if (!reason) fail(422, { rejectionReason: "Rejection reason is required." });
      Object.assign(row, { status: 3, rejectionReason: reason, rejectedBy: ctx.user._id });
      return { message: "manual.rejected" };
    },
  },
  {
    method: "POST",
    path: "/attendance/manual/revoke-penalty",
    auth: COMPANY_SIDE,
    permissions: role("penalty_review"),
    handler(ctx) {
      const row = time(ctx.db).manualEntries.find((entry) => entry._id === ctx.body.requestId && entry.companyId === companyOf(ctx.user));
      if (!row) fail(404, ctx.t("manual.not_found"));
      checkRevokeReason(ctx);
      if (row.status !== 2 || !row.isDayFinalAttendanceAction) fail(400, ctx.t("approval.Already_decided"));
      Object.assign(row, { status: 6, isDayFinalAttendanceAction: false });
      return { message: "manual.revoked" };
    },
  },

  /* Peer checks -------------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/peer-verifications",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    permissions: role("peer_verification_list"),
    handler(ctx) {
      const { query, user } = ctx;
      let rows = time(ctx.db).peerChecks.filter((row) => row.companyId === companyOf(user) && (!ownSite(user) || row.siteId === ownSite(user)));
      if (OBJECT_ID.test(String(query.siteId ?? ""))) rows = rows.filter((row) => row.siteId === query.siteId);
      if (/^[0-3]$/.test(String(query.status ?? ""))) rows = rows.filter((row) => row.status === Number(query.status));
      if (YMD.test(String(query.fromDate ?? ""))) rows = rows.filter((row) => ymd(row.createdAt) >= query.fromDate);
      if (YMD.test(String(query.toDate ?? ""))) rows = rows.filter((row) => ymd(row.createdAt) <= query.toDate);
      // The server escapes this search itself.
      const search = String(query.search ?? "").trim().toLowerCase();
      if (search) rows = rows.filter((row) => nameOf(ctx.db, row.guardId).toLowerCase().includes(search));
      const role = ctx.db.roles.find((entry) => entry._id === user.roleId);
      const withPhoto = user.userType !== COMPANY_ROLE || Boolean(role?.permissions.includes("peer_verification_view"));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "peer.list_found", data: data.map((row) => peerRow(ctx.db, row, withPhoto)), meta };
    },
  },
  {
    method: "POST",
    path: "/peer-verifications",
    auth: PEER_ASSIGNERS,
    permissions: role("peer_verification_add"),
    handler(ctx) {
      const siteId = requireId(ctx.body.siteId, { siteId: "siteId is required." });
      const guardId = requireId(ctx.body.guardId, { guardId: "guardId is required." });
      const { colleagueIds, minutes } = checkPeerBody(ctx);
      if (colleagueIds.includes(guardId)) fail(422, { colleagueIds: "The employee cannot check himself." });
      time(ctx.db).peerChecks.push({
        _id: newId(),
        companyId: companyOf(ctx.user),
        siteId,
        guardId,
        colleagueId: null,
        assignedColleagueIds: colleagueIds,
        status: 0,
        failureReason: null,
        photoUrl: "",
        submitNote: "",
        location: null,
        capturedAt: null,
        deadlineAt: new Date(Date.now() + minutes * 60_000).toISOString(),
        reviewNote: "",
        assignedBy: { _id: ctx.user._id, name: ctx.user.name, userType: ctx.user.userType },
        createdAt: new Date().toISOString(),
      });
      return { message: "peer.assigned" };
    },
  },

  /* Penalty options ---------------------------------------------------------------------------- */
  {
    method: "GET",
    path: "/penalty-options/active",
    auth: [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT, SITE_SUPERVISOR],
    handler(ctx) {
      return { message: "penalty.options_found", data: time(ctx.db).penaltyOptions.filter((row) => row.isActive === 1) };
    },
  },
];

export default routes;
