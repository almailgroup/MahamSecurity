/**
 * Account delete requests for the admin panel, like profileController's
 * getAccountDeleteRequestList and accountDeleteRequestApprovalReject (no permission key; the rules
 * are by account type).
 */
import { randomBytes } from "node:crypto";

import { fail, UserType } from "../lib/helpers.mjs";

const ADMIN_INBOX = [UserType.COMPANY, UserType.SUB_ADMIN];
const Status = { PENDING: 1, APPROVED: 2, REJECTED: 3 };

/** Requests made through POST /user/account-delete-request (profile.mjs) join the list. */
function syncNewRequests(db) {
  for (const userId of db.pendingDeleteRequests ?? []) {
    if (db.deleteRequests.some((row) => row.userId === userId && row.adminStatus === Status.PENDING)) continue;
    const user = db.users.find((entry) => entry._id === userId);
    if (!user || !ADMIN_INBOX.includes(user.userType)) continue;
    db.deleteRequests.push({
      _id: randomBytes(12).toString("hex"),
      userId,
      requesterName: user.name,
      requesterUserType: user.userType,
      status: Status.PENDING,
      companyStatus: null,
      siteStatus: null,
      adminStatus: Status.PENDING,
      adminActionBy: null,
      adminRejectReason: null,
      accountDeleteReason: null,
      createdAt: new Date().toISOString(),
      isDeleted: 0,
    });
  }
}

/** The menu badges follow the requests still waiting. */
function recount(db) {
  const waiting = (type) => db.deleteRequests.filter((row) => row.requesterUserType === type && row.adminStatus === Status.PENDING).length;
  db.summary.pendingAccountDeleteRequestsCompany = waiting(UserType.COMPANY);
  db.summary.pendingAccountDeleteRequestsSubAdmin = waiting(UserType.SUB_ADMIN);
}

/** `YYYY-MM-DD` read in UTC, as the backend does for the admin panel. */
function dayBound(value, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return null;
  return new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`).getTime();
}

function nameOf(db, row) {
  return db.users.find((user) => user._id === row.userId)?.name ?? row.requesterName ?? "";
}

const routes = [
  {
    method: "GET",
    path: "/user/account-delete-request-list",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN],
    handler(ctx) {
      const { db, user, query } = ctx;
      syncNewRequests(db);
      const page = Number.parseInt(query.page, 10) || 1;
      const limit = Number.parseInt(query.limit, 10) || 10;
      let rows = db.deleteRequests.filter((row) => row.isDeleted === 0);
      rows =
        user.userType === UserType.ADMIN
          ? rows.filter((row) => ADMIN_INBOX.includes(row.requesterUserType) && row.adminStatus !== null)
          : rows.filter((row) => (row.requesterUserType === UserType.COMPANY && row.adminStatus !== null) || row.userId === user._id);
      if (query.adminStatus) rows = rows.filter((row) => row.adminStatus === Number.parseInt(query.adminStatus, 10));
      if (query.requesterUserType) rows = rows.filter((row) => row.requesterUserType === Number.parseInt(query.requesterUserType, 10));
      const from = dayBound(query.startDate, false);
      const to = dayBound(query.endDate, true);
      if (from !== null) rows = rows.filter((row) => new Date(row.createdAt).getTime() >= from);
      if (to !== null) rows = rows.filter((row) => new Date(row.createdAt).getTime() <= to);
      const search = String(query.search ?? "").trim();
      if (search) {
        let regex;
        try {
          regex = new RegExp(search, "i");
        } catch {
          return fail(500, "Internal server error.");
        }
        rows = rows.filter((row) => regex.test(nameOf(db, row)));
      }
      rows = [...rows].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const data = rows.slice((page - 1) * limit, page * limit).map((row) => ({
        _id: row._id,
        userId: row.userId,
        name: nameOf(db, row),
        requesterUserType: row.requesterUserType,
        siteManagementId: null,
        siteId: null,
        siteName: "",
        status: row.status,
        companyStatus: row.companyStatus,
        companyActionBy: null,
        companyRejectReason: null,
        siteStatus: row.siteStatus,
        siteActionBy: null,
        siteRejectReason: null,
        adminStatus: row.adminStatus,
        adminActionBy: row.adminActionBy,
        adminRejectReason: row.adminRejectReason,
        accountDeleteReason: row.accountDeleteReason,
        escalatedAt: null,
        createdAt: row.createdAt,
        canSiteAct: false,
        canAdminAct: row.adminStatus === Status.PENDING && row.status === Status.PENDING && ADMIN_INBOX.includes(row.requesterUserType),
      }));
      return { data, meta: { total: rows.length, page, limit } };
    },
  },
  {
    method: "POST",
    path: "/user/account-delete-request-approval-reject",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN],
    handler(ctx) {
      const { db, user, body } = ctx;
      syncNewRequests(db);
      const status = Number(body.status);
      if (![Status.APPROVED, Status.REJECTED].includes(status)) fail(422, { status: "Invalid status" });
      const request = db.deleteRequests.find((row) => row._id === body.requestId && row.isDeleted === 0);
      if (!request) fail(404, ctx.t("error.account_delete_request_not_found"));
      if (status === Status.REJECTED && !String(body.rejectReason ?? "").trim()) fail(400, ctx.t("error.reject_reason_required"));
      if (request.userId === user._id) fail(403, ctx.t("error.you_are_not_authorized"));
      const actor =
        user.userType === UserType.ADMIN
          ? request.adminStatus !== null && ADMIN_INBOX.includes(request.requesterUserType)
          : request.requesterUserType === UserType.COMPANY && request.adminStatus !== null;
      if (!actor) fail(403, ctx.t("error.you_are_not_authorized"));
      if (request.adminStatus !== Status.PENDING) fail(409, ctx.t("error.company_already_acted_cannot_change"));

      request.adminStatus = status;
      request.status = status;
      request.adminActionBy = { _id: user._id, name: user.name, userType: user.userType };
      if (status === Status.REJECTED) request.adminRejectReason = String(body.rejectReason).trim();
      if (status === Status.APPROVED) {
        // A company takes every account under it along; a sub admin only their own.
        for (const account of db.users) {
          const gone = account._id === request.userId || (request.requesterUserType === UserType.COMPANY && account.companyId === request.userId);
          if (gone && account.isDeleted === 0) {
            account.isDeleted = 1;
            ctx.state.sessions.delete(account._id);
          }
        }
        // Employees and sites kept apart by the companies area's practice data, if it has any.
        for (const list of [db.guards, db.sites]) {
          for (const entry of list ?? []) if (entry.companyId === request.userId) entry.isDeleted = 1;
        }
      }
      db.pendingDeleteRequests = (db.pendingDeleteRequests ?? []).filter((id) => id !== request.userId);
      recount(db);
      return { message: "user.account_delete_request_updated_successfully" };
    },
  },
];

export default routes;
