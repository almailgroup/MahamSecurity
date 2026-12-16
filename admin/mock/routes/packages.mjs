/**
 * /package/*: list (with the backend's `data: {}` and no `meta` when nothing is found), add, edit,
 * soft delete (no check for companies still on the package) and the yearly revenue graph.
 */
import { fail, UserType } from "../lib/helpers.mjs";

import { companyDb, paging, pattern } from "./companies.mjs";

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const live = (db) => companyDb(db).packages.filter((entry) => entry.isDeleted === 0);

/** packageValidator / packageUpdateValidator. */
function validatePackage(ctx, { editing }) {
  const body = ctx.body;
  const errors = {};
  const set = (field, message) => {
    if (!errors[field]) errors[field] = message;
  };
  if (editing) {
    const current = live(ctx.db).find((entry) => entry._id === body.packageId);
    if (typeof body.packageId !== "string" || !body.packageId) set("packageId", ctx.t("package.package_id_invalid"));
    else if (!current) set("packageId", ctx.t("package.package_id_not_exist"));
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) set("title", ctx.t("validation.title_required"));
  else if (title.length < 2) set("title", ctx.t("validation.title_min"));
  else if (title.length > 50) set("title", ctx.t("validation.title_max"));
  else {
    // The backend matches the title as an unescaped pattern (Fact 14); a bad pattern is a 500.
    const regex = pattern(`^${title}$`);
    if (live(ctx.db).some((entry) => regex.test(entry.title) && (!editing || entry._id !== body.packageId))) {
      set("title", ctx.t("package.Package_title_already_exists"));
    }
  }
  const number = (field, required, invalid, positive, whole) => {
    const value = body[field];
    if (value === undefined || value === null || value === "") return set(field, ctx.t(required));
    if (typeof value !== "number" || !Number.isFinite(value) || (whole && !Number.isInteger(value)))
      return set(field, ctx.t(invalid));
    if (value <= 0) set(field, ctx.t(positive));
  };
  number("amount", "validation.amount_required", "validation.amount_invalid", "validation.amount_gt_zero", false);
  number(
    "guardLimit",
    "validation.guard_limit_required",
    "validation.guard_limit_invalid",
    "validation.guard_limit_gt_zero",
    true,
  );
  number(
    "siteLimit",
    "validation.site_limit_required",
    "validation.site_limit_invalid",
    "validation.site_limit_gt_zero",
    true,
  );
  if (Object.keys(errors).length > 0) fail(422, errors);
}

const ADMINS = [UserType.ADMIN, UserType.SUB_ADMIN];

const routes = [
  {
    method: "GET",
    path: "/package/get-package",
    auth: [...ADMINS, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD, UserType.SITE_SUPERVISOR],
    permissions: { [UserType.SUB_ADMIN]: ["package_list"] },
    handler(ctx) {
      let rows = live(ctx.db);
      const search = String(ctx.query.search ?? "").trim();
      if (search) {
        const regex = pattern(search);
        rows = rows.filter((entry) => regex.test(entry.title));
      }
      if (rows.length === 0) return { message: "package.Package_not_found", data: {} };
      rows = [...rows].sort((a, b) => b.amount - a.amount);
      const { data, meta } = paging(ctx.query, rows);
      return {
        data: data.map(
          ({ _id, title, interval, amount, guardLimit, siteLimit, showUserLoggedHistory, couponApplicable }) => ({
            _id,
            title,
            interval,
            amount,
            guardLimit,
            siteLimit,
            showUserLoggedHistory,
            couponApplicable,
          }),
        ),
        meta,
      };
    },
  },
  {
    method: "POST",
    path: "/package/add-package",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["package_list", "package_add"] },
    handler(ctx) {
      validatePackage(ctx, { editing: false });
      const { title, interval, amount, guardLimit, siteLimit } = ctx.body;
      companyDb(ctx.db).packages.push({
        _id: `66b1${Date.now().toString(16).padStart(20, "0")}`.slice(0, 24),
        title,
        interval: interval ?? null,
        amount,
        guardLimit,
        siteLimit,
        showUserLoggedHistory: false,
        couponApplicable: false,
        isDeleted: 0,
        createdAt: new Date().toISOString(),
      });
      return { message: "package.Package_created" };
    },
  },
  {
    method: "PUT",
    path: "/package/update-package",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["package_list", "package_update"] },
    handler(ctx) {
      validatePackage(ctx, { editing: true });
      const entry = live(ctx.db).find((item) => item._id === ctx.body.packageId);
      const { title, interval, amount, guardLimit, siteLimit } = ctx.body;
      // `$set` with undefined values leaves those fields as they are.
      for (const [key, value] of Object.entries({ title: title?.trim(), interval, amount, guardLimit, siteLimit })) {
        if (value !== undefined) entry[key] = value;
      }
      return { message: "package.Package_updated" };
    },
  },
  {
    method: "DELETE",
    path: "/package/delete-package",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["package_list", "package_delete"] },
    handler(ctx) {
      const id = String(ctx.query.packageId ?? "");
      if (!OBJECT_ID.test(id)) fail(500, `Cast to ObjectId failed for value "${id}"`);
      const entry = live(ctx.db).find((item) => item._id === id);
      if (!entry) fail(404, ctx.t("package.Package_not_found"));
      entry.isDeleted = 1;
      return { message: "package.Package_deleted" };
    },
  },
  {
    method: "GET",
    path: "/package/package-revenue-graph",
    auth: ADMINS,
    handler(ctx) {
      const year = Number.parseInt(ctx.query.year, 10) || new Date().getFullYear();
      const summaries = companyDb(ctx.db).packageSummaries;
      // Like the backend: each month runs from the 1st at 00:00 to the last day at 00:00, so
      // revenue recorded later on a month's last day is left out (a backend bug, kept on purpose).
      const data = MONTHS.map((month, index) => {
        const start = Date.UTC(year, index, 1) - 3 * 3_600_000;
        const end = Date.UTC(year, index + 1, 0) - 3 * 3_600_000;
        const amount = summaries
          .filter((row) => {
            const at = Date.parse(row.createdAt);
            return at >= start && at <= end;
          })
          .reduce((sum, row) => sum + Number(row.amount || 0), 0);
        return { month, amount };
      });
      return { message: "package.Package_revenue_graph", data };
    },
  },
];

export default routes;
