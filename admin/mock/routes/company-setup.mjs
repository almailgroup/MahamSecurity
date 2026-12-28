/**
 * Company setup on the practice server (batch C7): account delete and profile change requests,
 * the company profile, common settings, selfie reminders, holidays, attendance grace and employee
 * groups. Auth types, role permissions and refusals follow backend/src/routes/{user/profileRoutes,
 * profileUpdateRequest, company/companyRouter, setting/settingRouter, holiday, setting/graceConfigRoutes,
 * guard/guardGroupRoutes} and their controllers and validators.
 *
 * The account delete list and decision paths are also the Admin panel's (mock/routes/delete-requests.mjs):
 * those two routes are extended here in place, so Admin accounts keep their own handlers. Like the
 * backend, the list checks no permission. Paths with an id inside are served by a small dispatcher
 * (`dynamic`) that signs in and opens the request like the main router.
 */
import seedData from "../data/company-setup.mjs";
import { open, seal } from "../lib/envelope.mjs";
import { allPeople, fail, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import { companyDb, paging, pattern } from "./companies.mjs";
import deleteRoutes from "./delete-requests.mjs";

const { COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Every practice company keeps Kuwait time (UTC+3, no summer time). */
const ZONE_OFFSET = 3 * HOUR;
const role = (...names) => ({ [COMPANY_ROLE]: names });
const companyOf = (user) => (user.userType === COMPANY ? user._id : user.companyId);
const setup = (db) => db.companySetup;
const anyone = (db, id) => allPeople(db).find((entry) => entry._id === id) ?? null;
const live = (db, id) => allPeople(db).find((entry) => entry._id === id && entry.isDeleted === 0) ?? null;
const nameOf = (db, id) => anyone(db, id)?.name ?? "";
const actorOf = (user) => ({ _id: user._id, name: user.name, userType: user.userType });
const nowIso = () => new Date().toISOString();
const newId = (prefix) => `${prefix}${Date.now().toString(16)}${Math.floor(Math.random() * 0xffff).toString(16).padStart(4, "0")}`.padEnd(24, "0").slice(0, 24);

/** `YYYY-MM-DD` in the company's zone, as the backend reads the date filters. */
function dayStart(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return null;
  return Date.parse(`${value}T00:00:00Z`) - ZONE_OFFSET;
}
const inDays = (rows, query) => {
  const from = dayStart(query.startDate);
  const to = dayStart(query.endDate);
  return rows.filter((row) => {
    const at = Date.parse(row.createdAt);
    return (from === null || at >= from) && (to === null || at < to + DAY);
  });
};
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
const pageOf = (query) => {
  const page = Number.parseInt(query.page, 10) || 1;
  const limit = Number.parseInt(query.limit, 10) || 10;
  return { page, limit, slice: (rows) => rows.slice((page - 1) * limit, page * limit) };
};
const idsOf = (value) =>
  String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => OBJECT_ID.test(part))
    .slice(0, 100);

/* Account delete requests (the company side of /user/account-delete-request-*) --------------------- */

const DeleteStatus = { PENDING: 1, APPROVED: 2, REJECTED: 3, ESCALATED: 4 };
const COMPANY_INBOX = [GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR, COMPANY_ROLE];
const STAFF_INBOX = [GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR];
const inboxOf = (user) => (user.userType === COMPANY ? COMPANY_INBOX : STAFF_INBOX);

function companyDeleteList(ctx) {
  const { db, user, query } = ctx;
  const { page, limit, slice } = pageOf(query);
  let rows = setup(db).deleteRequests.filter(
    (row) => row.isDeleted === 0 && row.companyId === companyOf(user) && [DeleteStatus.APPROVED, DeleteStatus.ESCALATED].includes(row.siteStatus) && inboxOf(user).includes(row.requesterUserType),
  );
  if (query.siteStatus) {
    const wanted = Number.parseInt(query.siteStatus, 10);
    rows = rows.filter((row) => row.siteStatus === ([DeleteStatus.APPROVED, DeleteStatus.ESCALATED].includes(wanted) ? wanted : -1));
  }
  if (query.companyStatus) rows = rows.filter((row) => row.companyStatus === Number.parseInt(query.companyStatus, 10));
  if (query.requesterUserType) rows = rows.filter((row) => row.requesterUserType === Number.parseInt(query.requesterUserType, 10));
  const siteId = String(query.siteManagementId ?? query.siteId ?? "");
  if (OBJECT_ID.test(siteId)) rows = rows.filter((row) => row.siteId === siteId);
  rows = inDays(rows, query);
  const search = String(query.search ?? "").trim();
  if (search) {
    // The backend's own `new RegExp(search)`: an unescaped "(" fails the request.
    const regex = pattern(search);
    rows = rows.filter((row) => regex.test(nameOf(db, row.userId)));
  }
  rows = [...rows].sort(newestFirst);
  const data = slice(rows).map((row) => {
    const site = row.siteId ? anyone(db, row.siteId) : null;
    return {
      _id: row._id,
      userId: row.userId,
      name: nameOf(db, row.userId),
      requesterUserType: row.requesterUserType,
      siteManagementId: row.siteId,
      siteId: row.siteId,
      siteName: site?.name ?? "",
      status: row.status,
      companyStatus: row.companyStatus,
      companyActionBy: row.companyActionBy,
      companyRejectReason: row.companyRejectReason,
      siteStatus: row.siteStatus,
      siteActionBy: row.siteActionBy,
      siteRejectReason: row.siteRejectReason ?? null,
      adminStatus: row.adminStatus,
      adminActionBy: row.adminActionBy,
      adminRejectReason: row.adminRejectReason,
      accountDeleteReason: row.accountDeleteReason || null,
      escalatedAt: row.escalatedAt,
      createdAt: row.createdAt,
      canSiteAct: false,
      canAdminAct: false,
    };
  });
  return { message: "setup.list_found", data, meta: { total: rows.length, page, limit } };
}

function companyDeleteDecision(ctx) {
  const { db, user, body } = ctx;
  const status = Number(body.status);
  if (![DeleteStatus.APPROVED, DeleteStatus.REJECTED].includes(status)) fail(422, { status: "Invalid status" });
  const request = setup(db).deleteRequests.find((row) => row._id === body.requestId && row.isDeleted === 0);
  if (!request) fail(404, ctx.t("error.account_delete_request_not_found"));
  if (status === DeleteStatus.REJECTED && !String(body.rejectReason ?? "").trim()) fail(400, ctx.t("error.reject_reason_required"));
  if (request.userId === user._id) fail(403, ctx.t("error.you_are_not_authorized"));
  if (request.companyId !== companyOf(user) || !inboxOf(user).includes(request.requesterUserType)) fail(403, ctx.t("error.you_are_not_authorized"));
  if (![DeleteStatus.APPROVED, DeleteStatus.ESCALATED].includes(request.siteStatus)) fail(400, ctx.t("user.account_delete_request_pending_site_approval"));
  if (request.companyStatus !== DeleteStatus.PENDING) fail(409, ctx.t("error.company_already_acted_cannot_change"));

  request.companyStatus = status;
  request.companyActionBy = actorOf(user);
  if (status === DeleteStatus.REJECTED) {
    request.companyRejectReason = String(body.rejectReason).trim();
    request.status = DeleteStatus.REJECTED;
  } else {
    request.companyRejectReason = null;
    request.status = DeleteStatus.APPROVED;
    // Approving deletes that one account. A site's own grace rules go with it; its people stay.
    const account = live(db, request.userId);
    if (account) account.isDeleted = 1;
    if (request.requesterUserType === SITE_MANAGEMENT) {
      for (const rule of setup(db).graceConfigs) if (rule.siteManagmentId === request.userId) rule.isDeleted = true;
    }
  }
  return { message: "user.account_delete_request_updated_successfully" };
}

/** The Admin routes answer company accounts too (the backend has one handler for every panel). */
function extendDeleteRoute(method, path, handler, permissions) {
  const route = deleteRoutes.find((entry) => entry.method === method && entry.path === path);
  if (!route) throw new Error(`mock: ${method} ${path} is missing from delete-requests.mjs`);
  const admin = route.handler;
  route.auth = [...new Set([...route.auth, ...COMPANY_SIDE])];
  if (permissions) route.permissions = { ...(route.permissions ?? {}), ...permissions };
  route.handler = (ctx) => (COMPANY_SIDE.includes(ctx.user.userType) ? handler(ctx) : admin(ctx));
}
extendDeleteRoute("GET", "/user/account-delete-request-list", companyDeleteList);
extendDeleteRoute("POST", "/user/account-delete-request-approval-reject", companyDeleteDecision, role("account_delete_req_list", "account_delete_req_approve_reject"));

/* Profile change requests ------------------------------------------------------------------------ */

const ProfileStatus = { PENDING: 0, APPROVED: 1, REJECTED: 2, ESCALATED: 3 };
const ref = (db, id) => {
  const found = id ? anyone(db, id) : null;
  return found ? { _id: found._id, name: found.name } : id ?? null;
};

function profileList(ctx) {
  const { db, user, query } = ctx;
  const { page, limit, slice } = pageOf(query);
  let rows = setup(db).profileRequests.filter((row) => row.isDeleted === 0 && row.companyId === companyOf(user) && [ProfileStatus.APPROVED, ProfileStatus.ESCALATED].includes(row.siteStatus));
  if (query.status) rows = rows.filter((row) => row.status === Number.parseInt(query.status, 10));
  if (query.siteStatus) {
    const wanted = Number.parseInt(query.siteStatus, 10);
    rows = rows.filter((row) => row.siteStatus === ([ProfileStatus.APPROVED, ProfileStatus.ESCALATED].includes(wanted) ? wanted : -1));
  }
  if (query.companyStatus) rows = rows.filter((row) => row.companyStatus === Number.parseInt(query.companyStatus, 10));
  const siteId = String(query.siteManagementId ?? query.siteId ?? "");
  if (OBJECT_ID.test(siteId)) rows = rows.filter((row) => row.siteManagementId === siteId);
  rows = inDays(rows, query);
  const search = String(query.search ?? "").trim();
  if (search) {
    const regex = pattern(search);
    rows = rows.filter((row) => regex.test(nameOf(db, row.guardId)));
  }
  rows = [...rows].sort(newestFirst);
  const data = slice(rows).map((row) => ({ ...row, guardId: ref(db, row.guardId), siteManagementId: ref(db, row.siteManagementId) }));
  return { message: "setup.list_found", data, meta: { total: rows.length, page, limit } };
}

const TOP_FIELDS = ["name", "email", "mobile", "profileImage"];

function profileAction(ctx) {
  const { db, user, body, params } = ctx;
  const action = Number(body.action);
  if (![ProfileStatus.APPROVED, ProfileStatus.REJECTED].includes(action)) fail(422, { action: "Choose approve or reject." });
  if (action === ProfileStatus.REJECTED) {
    const reason = String(body.rejectionReason ?? "").trim();
    if (reason.length < 10 || reason.length > 250) fail(422, { rejectionReason: "Rejection reason must be 10 to 250 characters." });
  }
  const request = setup(db).profileRequests.find((row) => row._id === params.id && row.isDeleted === 0);
  if (!request || request.companyId !== companyOf(user)) fail(404, ctx.t("guard.profile_request_not_found"));
  if (request.status !== ProfileStatus.PENDING || request.companyStatus !== ProfileStatus.PENDING) fail(400, ctx.t("guard.profile_request_already_processed"));
  if (![ProfileStatus.APPROVED, ProfileStatus.ESCALATED].includes(request.siteStatus)) fail(400, ctx.t("guard.profile_request_pending_site_approval"));
  const person = live(db, request.guardId);
  if (!person) fail(404, "Employee not found.");
  if (action === ProfileStatus.APPROVED) {
    const others = allPeople(db).filter((entry) => entry._id !== person._id && entry.isDeleted === 0);
    const email = request.email?.requestedValue;
    if (email && others.some((entry) => String(entry.email ?? "").toLowerCase() === String(email).toLowerCase())) fail(400, ctx.t("validation.email_already_exist"));
    const mobile = request.mobile?.requestedValue;
    if (mobile && others.some((entry) => entry.mobile === mobile)) fail(400, ctx.t("validation.mobile_already_exist"));
    for (const [field, value] of Object.entries(request)) {
      if (!value || typeof value !== "object" || !("requestedValue" in value)) continue;
      if (TOP_FIELDS.includes(field)) person[field] = value.requestedValue;
      else person.guard = { ...(person.guard ?? {}), [field]: value.requestedValue };
    }
  }
  request.status = action;
  request.companyStatus = action;
  request.companyApprovedBy = actorOf(user);
  request.rejectionReason = action === ProfileStatus.REJECTED ? String(body.rejectionReason).trim() : "";
  return { message: "guard.profile_request_updated" };
}

/* Company profile -------------------------------------------------------------------------------- */

function settingsOf(db, company) {
  const all = setup(db).companySettings;
  all[company] ??= { companyName: "", address: {}, logo: "", attendanceTimezone: "" };
  return all[company];
}

function validZone(zone) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function saveCompanySettings(ctx) {
  const { db, user, body } = ctx;
  const problems = {};
  const name = String(body.companyName ?? "").trim();
  if (name.length < 2 || name.length > 100) problems.companyName = "Company name must be 2 to 100 characters.";
  const address = String(body.address ?? "").trim();
  if (address.length < 2 || address.length > 255) problems.address = "Address must be 2 to 255 characters.";
  if (!OBJECT_ID.test(String(body.countryId ?? ""))) problems.countryId = "Country is required.";
  const zip = String(body.zipcode ?? "").trim();
  if (zip.length < 4 || zip.length > 10 || !/^[A-Za-z0-9 -]+$/.test(zip)) problems.zipcode = "Enter a valid zip code.";
  const zone = String(body.attendanceTimezone ?? "").trim();
  if (zone && !validZone(zone)) problems.attendanceTimezone = "Invalid time zone.";
  if (Object.keys(problems).length > 0) fail(422, problems);
  const stored = settingsOf(db, companyOf(user));
  const created = !stored.companyName;
  Object.assign(stored, {
    companyName: name,
    address: { fullAddress: address, street: String(body.street ?? stored.address?.street ?? ""), city: body.city ?? "", state: body.state ?? "", country: body.country ?? "", zipCode: zip },
    countryId: body.countryId,
    stateId: OBJECT_ID.test(String(body.stateId ?? "")) ? body.stateId : null,
    cityId: OBJECT_ID.test(String(body.cityId ?? "")) ? body.cityId : null,
    clientNumberPrefix: body.clientNumberPrefix ?? stored.clientNumberPrefix ?? "",
    logo: String(body.logo ?? ""),
    ...(zone ? { attendanceTimezone: zone } : {}),
  });
  return { message: created ? "companySettings.Company_add_settings_updated" : "companySettings.Company_settings_updated" };
}

/* Common settings -------------------------------------------------------------------------------- */

const COMMON_LIMITS = {
  earlyCheckInTime: [5, 120],
  autoCheckoutAfterShiftMinutes: [5, 480],
  profileUpdateThreshold: [30, 10080],
  accountDeleteThreshold: [30, 10080],
  leaveEscalationThreshold: [30, 10080],
  attendanceApprovalEscalationThreshold: [30, 10080],
  leavePendingReminderIntervalMinutes: [1, 10080],
  supportTicketReminderInterval: [5, 10080],
  supportTicketEscalationInterval: [5, 10080],
  complaintReminderMinutes: [5, 10080],
  complaintEscalationMinutes: [5, 10080],
  incidentReminderMinutes: [15, 10080],
  incidentAutoUnassignMinutes: [60, 10080],
  guardOneTimeTaskReminderMinutes: [30, 1440],
  guardDailyTaskReminderMinutes: [30, 1440],
  guardWeeklyTaskReminderMinutes: [30, 1440],
  siteOneTimeTaskReminderMinutes: [30, 1440],
  siteDailyTaskReminderMinutes: [30, 1440],
  siteWeeklyTaskReminderMinutes: [30, 1440],
};
const COMMON_PAIRS = [
  ["supportTicketReminderInterval", "supportTicketEscalationInterval", "Reminder must be less than escalation."],
  ["complaintReminderMinutes", "complaintEscalationMinutes", "Reminder must be less than escalation."],
  ["incidentReminderMinutes", "incidentAutoUnassignMinutes", "Reminder must be less than auto unassign."],
];

function saveCommonSettings(ctx) {
  const { db, user, body } = ctx;
  const problems = {};
  if (![1, 2].includes(Number(body.type))) problems.type = "Type is required.";
  for (const [field, [min, max]] of Object.entries(COMMON_LIMITS)) {
    const value = body[field];
    if (value === undefined || value === null) continue;
    if (!Number.isInteger(value) || value < min || value > max) problems[field] = `Must be between ${min} and ${max}.`;
  }
  for (const [first, second, message] of COMMON_PAIRS) {
    if (Number.isInteger(body[first]) && Number.isInteger(body[second]) && body[first] >= body[second]) problems[first] = message;
  }
  if (Object.keys(problems).length > 0) fail(422, problems);
  const company = companyOf(user);
  const all = setup(db).commonSettings;
  const created = !all[company];
  const stored = (all[company] ??= {});
  for (const field of Object.keys(COMMON_LIMITS)) if (body[field] !== undefined) stored[field] = body[field];
  stored.type = Number(body.type);
  if (body.guardAssetReturnEnabled !== undefined) stored.guardAssetReturnEnabled = Boolean(body.guardAssetReturnEnabled);
  if (body.guardLeavePolicyVisible !== undefined) stored.guardLeavePolicyVisible = Boolean(body.guardLeavePolicyVisible);
  if (Number(body.applyTo) === 1 && body.guardAssetReturnEnabled !== undefined) {
    for (const guard of db.guards.filter((entry) => entry.companyId === company)) guard.assetReturnEnabled = Boolean(body.guardAssetReturnEnabled);
  }
  return { message: created ? "setting.created_successfully" : "setting.updated_successfully" };
}

/* Selfie reminders ------------------------------------------------------------------------------- */

const SELFIE_NUMBERS = {
  selfieReminderCount: [1, 20],
  selfieActionTimeoutMinutes: [3, 120],
  selfieWarningUploadMinutes: [1, 120],
  selfieReminderResendCooldownMinutes: [1, 1440],
};
const SELFIE_MAX = { selfieReminderCount: 20, selfieActionTimeoutMinutes: 120, selfieWarningUploadMinutes: 120, selfieReminderResendCooldownMinutes: 1440 };

function selfieOf(db, company) {
  const all = setup(db).selfie;
  all[company] ??= { defaults: { selfieReminderEnabled: false, selfieReminderCount: 0, selfieActionTimeoutMinutes: 15, selfieWarningUploadMinutes: 15, selfieReminderResendCooldownMinutes: 30 }, sites: {} };
  return all[company];
}

function checkSelfie(values, path, problems) {
  for (const [field, [min, max]] of Object.entries(SELFIE_NUMBERS)) {
    const value = values[field];
    if (value !== undefined && value !== null && (!Number.isInteger(value) || value < 0 || value > SELFIE_MAX[field])) problems[`${path}${field}`] = `Must be between 0 and ${max}.`;
    else if (values.selfieReminderEnabled === true && (value === undefined || value === null || value < min)) problems[`${path}${field}`] = `Required when reminders are on (at least ${min}).`;
  }
}

function saveSelfie(ctx) {
  const { db, user, body } = ctx;
  const problems = {};
  if (typeof body.selfieReminderEnabled !== "boolean") problems.selfieReminderEnabled = "Choose on or off.";
  checkSelfie(body, "", problems);
  const overrides = Array.isArray(body.siteOverrides) ? body.siteOverrides : [];
  overrides.forEach((entry, index) => {
    if (!OBJECT_ID.test(String(entry?.siteId ?? ""))) problems[`siteOverrides.${index}.siteId`] = "Site is required.";
    else checkSelfie(entry, `siteOverrides.${index}.`, problems);
  });
  if (Object.keys(problems).length > 0) fail(422, problems);
  const company = companyOf(user);
  const stored = selfieOf(db, company);
  stored.defaults = Object.fromEntries(["selfieReminderEnabled", ...Object.keys(SELFIE_NUMBERS)].map((field) => [field, body[field]]));
  stored.sites = {};
  for (const entry of overrides) {
    const site = live(db, entry.siteId);
    if (!site || site.companyId !== company || site.userType !== SITE_MANAGEMENT) continue;
    stored.sites[entry.siteId] = Object.fromEntries(["selfieReminderEnabled", ...Object.keys(SELFIE_NUMBERS)].map((field) => [field, entry[field] ?? null]));
  }
  return { message: "setting.updated_successfully" };
}

/* Holidays --------------------------------------------------------------------------------------- */

const HOLIDAY_TITLE = /^[\p{L}\p{M}0-9 ]+$/u;

function holidayList(ctx) {
  const { db, user, query } = ctx;
  let rows = setup(db).holidays.filter((row) => row.isDeleted === 0 && row.companyId === companyOf(user));
  const search = String(query.search ?? "").trim();
  if (search) {
    const regex = pattern(search);
    rows = rows.filter((row) => regex.test(row.title));
  }
  const from = dayStart(query.startDate);
  const to = dayStart(query.endDate);
  rows = rows.filter((row) => {
    const at = Date.parse(row.date);
    return (from === null || at >= from) && (to === null || at < to + DAY);
  });
  rows = [...rows].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const { data, meta } = paging(query, rows);
  return { message: "setup.list_found", data: data.map(({ _id, title, date }) => ({ _id, title, date })), meta };
}

function saveHolidays(ctx) {
  const { db, user, body } = ctx;
  if (!Array.isArray(body.holidays)) fail(422, { holidays: "Holidays are required." });
  // The backend checks the first holiday only.
  const first = body.holidays[0];
  if (first) {
    const title = String(first.title ?? "").trim();
    if (!title) fail(422, { title: "Title is required." });
    if (title.length < 2) fail(422, { title: "Title must be at least 2 characters." });
    if (title.length > 255) fail(422, { title: "Title must be at most 255 characters." });
    if (!HOLIDAY_TITLE.test(title)) fail(422, { title: "Title can contain only letters, numbers and spaces." });
    const date = String(first.date ?? "");
    if (!date) fail(422, { date: "Date is required." });
    if (Number.isNaN(Date.parse(date))) fail(422, { date: "Invalid date format." });
    if (new Date(date) < new Date()) fail(422, { date: "Past dates are not allowed." });
  }
  const company = companyOf(user);
  const rows = setup(db).holidays;
  for (const id of Array.isArray(body.removeHolidays) ? body.removeHolidays : []) {
    const row = rows.find((entry) => entry._id === id && entry.companyId === company && entry.isDeleted === 0);
    if (row) row.isDeleted = 1;
  }
  for (const entry of body.holidays) {
    const ymd = String(entry.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) continue;
    const date = new Date(Date.parse(`${ymd}T00:00:00Z`) - ZONE_OFFSET).toISOString();
    // The same day twice is skipped without a word.
    if (rows.some((row) => row.companyId === company && row.isDeleted === 0 && row.date === date)) continue;
    rows.push({ _id: newId("67c72f"), companyId: company, title: String(entry.title ?? "").trim(), date, isDeleted: 0, createdAt: nowIso() });
  }
  return { message: "holidaySetting.Holiday_setting_updated" };
}

/* Attendance grace ------------------------------------------------------------------------------- */

const SCOPES = ["COMPANY", "SITE", "GROUP", "GUARD"];
const TARGET = { SITE: "siteManagmentId", GROUP: "guardGroupId", GUARD: "guardId" };
const assigneeOf = (value) => (Number(value) === SITE_SUPERVISOR ? SITE_SUPERVISOR : GUARD);
const graceRules = (db, company) => setup(db).graceConfigs.filter((rule) => rule.companyId === company && !rule.isDeleted);
const groupsOf = (db, company) => setup(db).guardGroups.filter((group) => group.companyId === company && !group.isDeleted);

function populatedRule(db, rule) {
  const group = rule.guardGroupId ? setup(db).guardGroups.find((entry) => entry._id === rule.guardGroupId) : null;
  const person = (id) => {
    const found = id ? anyone(db, id) : null;
    return found ? { _id: found._id, name: found.name, email: found.email, mobile: found.mobile } : id;
  };
  return { ...rule, guardId: person(rule.guardId), siteManagmentId: person(rule.siteManagmentId), guardGroupId: group ? { _id: group._id, name: group.name, description: group.description } : rule.guardGroupId };
}

function graceList(ctx) {
  const { db, user, query } = ctx;
  let rows = graceRules(db, companyOf(user));
  const assignee = assigneeOf(query.assigneeUserType);
  const sites = idsOf(query.siteManagmentIds);
  const people = idsOf(query.guardIds);
  if (SCOPES.includes(query.scopeType)) rows = rows.filter((rule) => rule.scopeType === query.scopeType);
  for (const field of ["siteManagmentId", "guardGroupId", "guardId"]) if (OBJECT_ID.test(String(query[field] ?? ""))) rows = rows.filter((rule) => rule[field] === query[field]);
  if (sites.length > 0) rows = rows.filter((rule) => rule.scopeType === "SITE" && sites.includes(rule.siteManagmentId) && rule.assigneeUserType === assignee);
  else if (query.scopeType === "SITE" || query.scopeType === "COMPANY") rows = rows.filter((rule) => rule.assigneeUserType === assignee);
  if (people.length > 0) rows = rows.filter((rule) => rule.scopeType === "GUARD" && people.includes(rule.guardId) && rule.assigneeUserType === assignee);
  const scoped = sites.length > 0 || people.length > 0;
  const page = scoped ? 1 : Math.max(1, Number(query.page) || 1);
  const limit = scoped ? Math.max(sites.length, people.length, 1) : Math.min(100, Math.max(1, Number(query.limit) || 10));
  const data = rows.slice((page - 1) * limit, page * limit).map((rule) => populatedRule(db, rule));
  return { message: "setup.list_found", data, meta: { total: rows.length, page, limit } };
}

function graceMinutes(body) {
  const problems = {};
  for (const [field, key] of [["lateCheckInTime", "setting.grace_late_range"], ["earlyCheckOutTime", "setting.grace_early_range"]]) {
    if (!Number.isInteger(body[field]) || body[field] < 0 || body[field] > 240) problems[field] = key;
  }
  return problems;
}

function createGrace(ctx) {
  const { db, user, body } = ctx;
  const company = companyOf(user);
  const problems = Object.fromEntries(Object.entries(graceMinutes(body)).map(([field, key]) => [field, ctx.t(key)]));
  if (!SCOPES.includes(body.scopeType)) problems.scopeType = "Scope type is required.";
  const target = TARGET[body.scopeType];
  if (target && !OBJECT_ID.test(String(body[target] ?? ""))) problems[target] = "Target is required.";
  if (Object.keys(problems).length > 0) fail(422, problems);
  const assigneeUserType = assigneeOf(body.assigneeUserType);
  if (body.scopeType === "SITE") {
    const site = live(db, body.siteManagmentId);
    if (!site || site.companyId !== company || site.userType !== SITE_MANAGEMENT) fail(404, ctx.t("setting.grace_not_found"));
  }
  if (body.scopeType === "GUARD") {
    const person = live(db, body.guardId);
    if (!person || person.companyId !== company || person.userType !== assigneeUserType) fail(404, ctx.t("setting.grace_guard_not_in_company"));
  }
  if (body.scopeType === "GROUP" && !groupsOf(db, company).some((group) => group._id === body.guardGroupId)) fail(404, ctx.t("guard_group.not_found"));
  const existing = graceRules(db, company).find(
    (rule) => rule.scopeType === body.scopeType && rule.assigneeUserType === assigneeUserType && (!target || rule[target] === body[target]),
  );
  if (existing) fail(409, ctx.t("setting.grace_already_exists"));
  const rule = {
    _id: newId("67c73f"),
    companyId: company,
    scopeType: body.scopeType,
    assigneeUserType,
    guardId: body.scopeType === "GUARD" ? body.guardId : null,
    guardGroupId: body.scopeType === "GROUP" ? body.guardGroupId : null,
    siteManagmentId: body.scopeType === "SITE" ? body.siteManagmentId : null,
    lateCheckInTime: body.lateCheckInTime,
    earlyCheckOutTime: body.earlyCheckOutTime,
    isDeleted: false,
    createdAt: nowIso(),
  };
  setup(db).graceConfigs.push(rule);
  return { message: "setting.grace_config_created", data: rule };
}

function findRule(ctx) {
  const rule = graceRules(ctx.db, companyOf(ctx.user)).find((entry) => entry._id === ctx.params.id);
  if (!rule) fail(404, ctx.t("setting.grace_not_found"));
  return rule;
}

function baseline(ctx) {
  const assigneeUserType = assigneeOf(ctx.query.assigneeUserType);
  const rule = graceRules(ctx.db, companyOf(ctx.user)).find((entry) => entry.scopeType === "COMPANY" && entry.assigneeUserType === assigneeUserType);
  return {
    data: {
      configId: rule?._id ?? null,
      lateCheckInTime: rule ? rule.lateCheckInTime : 15,
      earlyCheckOutTime: rule ? rule.earlyCheckOutTime : 15,
      sourceType: rule ? "COMPANY" : "DEFAULT",
      assigneeUserType,
    },
  };
}

/** Which grace applies to one person: their own, their group's, their site's, the company's, the system's. */
function resolve(ctx) {
  const { db, user, params } = ctx;
  const company = companyOf(user);
  const person = live(db, params.guardId);
  if (!person || person.companyId !== company || ![GUARD, SITE_SUPERVISOR].includes(person.userType)) fail(404, ctx.t("setting.grace_guard_not_in_company"));
  const assignee = person.userType;
  const rules = graceRules(db, company).filter((rule) => rule.assigneeUserType === assignee);
  const group = groupsOf(db, company).find((entry) => entry.assigneeUserType === assignee && entry.guardIds.includes(person._id));
  const siteId = assignee === GUARD ? (person.siteDetails?._id ?? null) : (person.supervisor?.siteManagementIds?.[0] ?? null);
  const site = siteId ? live(db, siteId) : null;
  const own = rules.find((rule) => rule.scopeType === "GUARD" && rule.guardId === person._id);
  const ofGroup = group ? rules.find((rule) => rule.scopeType === "GROUP" && rule.guardGroupId === group._id) : null;
  const ofSite = site ? rules.find((rule) => rule.scopeType === "SITE" && rule.siteManagmentId === site._id) : null;
  const ofCompany = rules.find((rule) => rule.scopeType === "COMPANY");
  const [sourceType, rule, sourceName] = own
    ? ["GUARD", own, person.name]
    : ofGroup
      ? ["GROUP", ofGroup, group.name]
      : ofSite
        ? ["SITE", ofSite, site.name]
        : ofCompany
          ? ["COMPANY", ofCompany, ctx.t("setting.grace_source_company")]
          : ["DEFAULT", null, ctx.t("setting.grace_source_default")];
  return {
    data: {
      guardId: person._id,
      guardName: person.name,
      groupName: group?.name ?? "",
      siteName: site?.name ?? "",
      siteSource: site ? "PROFILE" : "NONE",
      sourceType,
      sourceName,
      lateCheckInTime: rule ? rule.lateCheckInTime : 15,
      earlyCheckOutTime: rule ? rule.earlyCheckOutTime : 15,
    },
  };
}

/* Employee groups -------------------------------------------------------------------------------- */

const nameKey = (name) => String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function groupRow(db, group) {
  const rule = graceRules(db, group.companyId).find((entry) => entry.scopeType === "GROUP" && entry.guardGroupId === group._id) ?? null;
  return { _id: group._id, name: group.name, description: group.description, assigneeUserType: group.assigneeUserType, createdAt: group.createdAt, memberCount: group.guardIds.length, graceConfig: rule };
}

function groupList(ctx) {
  const { db, user, query } = ctx;
  const assignee = assigneeOf(query.assigneeUserType);
  let rows = groupsOf(db, companyOf(user)).filter((group) => group.assigneeUserType === assignee);
  const search = String(query.search ?? "").trim();
  // This list escapes the search itself.
  if (search) rows = rows.filter((group) => new RegExp(escapeRegex(search), "i").test(group.name));
  rows = [...rows].sort(newestFirst);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  return { message: "setup.list_found", data: rows.slice((page - 1) * limit, page * limit).map((group) => groupRow(db, group)), meta: { total: rows.length, page, limit } };
}

function checkGroupBody(body, problems = {}) {
  const name = String(body.name ?? "").trim();
  if (!name || name.length > 100) problems.name = "Group name must be 1 to 100 characters.";
  if (String(body.description ?? "").trim().length > 500) problems.description = "Description must be at most 500 characters.";
  if (Object.keys(problems).length > 0) fail(422, problems);
  return { name, description: String(body.description ?? "").trim() };
}

function createGroup(ctx) {
  const { db, user, body } = ctx;
  const { name, description } = checkGroupBody(body);
  const company = companyOf(user);
  const assigneeUserType = assigneeOf(body.assigneeUserType);
  if (groupsOf(db, company).some((group) => group.assigneeUserType === assigneeUserType && nameKey(group.name) === nameKey(name))) fail(409, ctx.t("guard_group.name_exists"));
  const group = { _id: newId("67c74f"), companyId: company, name, description, assigneeUserType, guardIds: [], isDeleted: false, createdAt: nowIso() };
  setup(db).guardGroups.push(group);
  return { message: "guard_group.created", data: groupRow(db, group) };
}

function findGroup(ctx) {
  const group = groupsOf(ctx.db, companyOf(ctx.user)).find((entry) => entry._id === ctx.params.id);
  if (!group) fail(404, ctx.t("guard_group.not_found"));
  return group;
}

function groupDetails(ctx) {
  const group = findGroup(ctx);
  const members = group.guardIds
    .map((id) => live(ctx.db, id))
    .filter(Boolean)
    .map((person) => ({ _id: person._id, name: person.name, email: person.email, mobile: person.mobile, guardNumber: person.guard?.guardNumber ?? person.supervisor?.supervisorNumber ?? "" }));
  return { message: "setup.details_found", data: { ...groupRow(ctx.db, group), members, memberCount: members.length } };
}

function assignments(ctx) {
  const data = groupsOf(ctx.db, companyOf(ctx.user)).flatMap((group) => group.guardIds.map((guardId) => ({ guardId, groupId: group._id, groupName: group.name })));
  return { message: "setup.list_found", data };
}

/* The dispatcher for paths with an id inside (like company-ops.mjs) ------------------------------- */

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
        companyDb(state.db);
        const ctx = { query, body: body ?? {}, user, lang, t: translate(lang), state, params: match.groups ?? {}, get db() { return state.db; } };
        const result = await route.handler(ctx);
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
const GRACE_EDIT = role("grace_setting_update");
const GRACE_VIEW = role("grace_setting_view");

const profileDynamic = [
  {
    method: "PUT",
    pattern: new RegExp(`^/profile-update-requests/${ID}/action$`),
    auth: [...COMPANY_SIDE, SITE_SUPERVISOR],
    permissions: role("request_profile_status_action"),
    handler: (ctx) => (ctx.user.userType === SITE_SUPERVISOR ? fail(403, "Site supervisors decide in the app.") : profileAction(ctx)),
  },
];

const graceDynamic = [
  { method: "GET", pattern: /^\/grace-config\/baseline$/, auth: COMPANY_SIDE, permissions: GRACE_VIEW, handler: baseline },
  { method: "GET", pattern: /^\/grace-config\/resolve\/(?<guardId>[^/]+)$/, auth: COMPANY_SIDE, permissions: GRACE_VIEW, handler: resolve },
  {
    method: "PUT",
    pattern: new RegExp(`^/grace-config/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const rule = findRule(ctx);
      const problems = graceMinutes(ctx.body);
      if (Object.keys(problems).length > 0) fail(422, Object.fromEntries(Object.entries(problems).map(([field, key]) => [field, ctx.t(key)])));
      rule.lateCheckInTime = ctx.body.lateCheckInTime;
      rule.earlyCheckOutTime = ctx.body.earlyCheckOutTime;
      return { message: "setting.grace_config_updated", data: rule };
    },
  },
  {
    method: "DELETE",
    pattern: new RegExp(`^/grace-config/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const rule = findRule(ctx);
      if (rule.scopeType === "COMPANY") fail(400, ctx.t("setting.grace_company_cannot_delete"));
      rule.isDeleted = true;
      return { message: "setting.grace_config_deleted" };
    },
  },
];

const groupDynamic = [
  { method: "GET", pattern: /^\/guard-groups\/assignments$/, auth: COMPANY_SIDE, permissions: role("guard_list", "grace_setting_view"), anyPermission: true, handler: assignments },
  { method: "GET", pattern: new RegExp(`^/guard-groups/${ID}$`), auth: COMPANY_SIDE, permissions: role("guard_list", "grace_setting_view"), anyPermission: true, handler: groupDetails },
  {
    method: "PUT",
    pattern: new RegExp(`^/guard-groups/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const group = findGroup(ctx);
      const { name, description } = checkGroupBody(ctx.body);
      if (groupsOf(ctx.db, group.companyId).some((entry) => entry._id !== group._id && entry.assigneeUserType === group.assigneeUserType && nameKey(entry.name) === nameKey(name))) {
        fail(409, ctx.t("guard_group.name_exists"));
      }
      Object.assign(group, { name, description });
      return { message: "guard_group.updated", data: groupRow(ctx.db, group) };
    },
  },
  {
    method: "DELETE",
    pattern: new RegExp(`^/guard-groups/${ID}$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const group = findGroup(ctx);
      group.isDeleted = true;
      group.guardIds = [];
      for (const rule of setup(ctx.db).graceConfigs) if (rule.guardGroupId === group._id) rule.isDeleted = true;
      return { message: "guard_group.deleted" };
    },
  },
  {
    method: "POST",
    pattern: new RegExp(`^/guard-groups/${ID}/members$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const group = findGroup(ctx);
      const guardId = String(ctx.body.guardId ?? "");
      if (!OBJECT_ID.test(guardId)) fail(400, "Invalid group or employee id.");
      const person = live(ctx.db, guardId);
      if (!person || person.companyId !== group.companyId || person.userType !== group.assigneeUserType) fail(404, ctx.t("setting.grace_guard_not_in_company"));
      const other = groupsOf(ctx.db, group.companyId).find((entry) => entry._id !== group._id && entry.guardIds.includes(guardId));
      if (other) fail(422, ctx.t("guard_group.guards_already_in_group", { guard: person.name, groupName: other.name }));
      if (!group.guardIds.includes(guardId)) group.guardIds.push(guardId);
      return { message: "guard_group.member_added" };
    },
  },
  {
    method: "DELETE",
    pattern: new RegExp(`^/guard-groups/${ID}/members/(?<guardId>[a-f0-9]{24})$`),
    auth: COMPANY_SIDE,
    permissions: GRACE_EDIT,
    handler(ctx) {
      const group = findGroup(ctx);
      group.guardIds = group.guardIds.filter((id) => id !== ctx.params.guardId);
      return { message: "guard_group.member_removed" };
    },
  },
];

/* Routes ----------------------------------------------------------------------------------------- */

const routes = [
  { method: "GET", path: "/profile-update-requests", auth: COMPANY_SIDE, permissions: role("view_request_profile_list"), handler: profileList },
  {
    method: "GET",
    path: "/company/get-company-settings",
    auth: COMPANY_SIDE,
    permissions: role("company_setting_view"),
    handler(ctx) {
      companyDb(ctx.db);
      const stored = setup(ctx.db).companySettings[companyOf(ctx.user)];
      return { message: "setup.details_found", data: stored ? { companyId: companyOf(ctx.user), ...stored } : null };
    },
  },
  { method: "POST", path: "/company/create-company-settings", auth: COMPANY_SIDE, permissions: role("company_setting_view", "company_setting_update"), handler: saveCompanySettings },
  {
    method: "GET",
    path: "/setting/get-setting",
    auth: COMPANY_SIDE,
    permissions: role("common_setting_view"),
    handler(ctx) {
      const stored = setup(ctx.db).commonSettings[companyOf(ctx.user)];
      return { message: "setup.details_found", data: stored ? [{ companyId: companyOf(ctx.user), ...stored }] : [] };
    },
  },
  { method: "POST", path: "/setting/add-update-setting", auth: COMPANY_SIDE, permissions: role("common_setting_view", "common_setting_update"), handler: saveCommonSettings },
  {
    method: "GET",
    path: "/setting/selfie-reminder",
    auth: COMPANY_SIDE,
    permissions: role("selfie_reminder_setting_view"),
    handler(ctx) {
      const db = companyDb(ctx.db);
      const company = companyOf(ctx.user);
      const stored = selfieOf(db, company);
      const sites = db.sites.filter((site) => site.companyId === company && site.isDeleted === 0);
      return {
        message: "setup.details_found",
        data: {
          companyDefaults: stored.defaults,
          siteOverrides: Object.entries(stored.sites)
            .map(([siteId, values]) => ({ siteId, siteName: sites.find((site) => site._id === siteId)?.name ?? "", ...values }))
            .filter((entry) => entry.siteName),
          sites: sites
            .filter((site) => site.isActive === 1)
            .map(({ _id, name }) => ({ _id, name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        },
      };
    },
  },
  { method: "PUT", path: "/setting/selfie-reminder", auth: COMPANY_SIDE, permissions: role("selfie_reminder_setting_view", "selfie_reminder_setting_update"), handler: saveSelfie },
  { method: "GET", path: "/holiday-setting/get-holiday-setting", auth: [...COMPANY_SIDE, GUARD, SITE_SUPERVISOR], permissions: role("holiday_setting_view"), handler: holidayList },
  { method: "POST", path: "/holiday-setting/add-holiday-setting", auth: COMPANY_SIDE, permissions: role("holiday_setting_view", "holiday_setting_update"), handler: saveHolidays },
  { method: "GET", path: "/grace-config", auth: COMPANY_SIDE, permissions: GRACE_VIEW, handler: graceList },
  { method: "POST", path: "/grace-config", auth: COMPANY_SIDE, permissions: GRACE_EDIT, handler: createGrace },
  { method: "GET", path: "/guard-groups", auth: COMPANY_SIDE, permissions: role("guard_list", "grace_setting_view"), anyPermission: true, handler: groupList },
  { method: "POST", path: "/guard-groups", auth: COMPANY_SIDE, permissions: GRACE_EDIT, handler: createGroup },
  { prefix: "/profile-update-requests/", handler: dynamic(profileDynamic) },
  { prefix: "/grace-config/", handler: dynamic(graceDynamic) },
  { prefix: "/guard-groups/", handler: dynamic(groupDynamic) },
];

export default routes;
