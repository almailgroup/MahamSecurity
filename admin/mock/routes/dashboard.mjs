/** /dashboard/*: the pending counts behind the menu badges, and the admin dashboard totals. */
import { UserType } from "../lib/helpers.mjs";

import { companyDb, liveCompanies } from "./companies.mjs";
import { companyDashboard, companySummary, isCompanySide } from "./company-shell.mjs";

/** Same "today" as the server: since midnight (Kuwait time on the practice server). */
const startOfToday = () => {
  const kuwait = new Date(Date.now() + 3 * 3_600_000);
  return Date.UTC(kuwait.getUTCFullYear(), kuwait.getUTCMonth(), kuwait.getUTCDate()) - 3 * 3_600_000;
};

const routes = [
  {
    method: "GET",
    path: "/dashboard/today-attendance-summary",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
    handler(ctx) {
      if (isCompanySide(ctx.user)) return companySummary(ctx);
      const summary = ctx.db.summary;
      const owner = ctx.user.userType === UserType.ADMIN;
      // The owner's number counts company and sub admin requests; a sub admin's counts companies only.
      const pendingAccountDeleteRequests =
        summary.pendingAccountDeleteRequestsCompany + (owner ? summary.pendingAccountDeleteRequestsSubAdmin : 0);
      return {
        data: {
          ...summary,
          pendingAccountDeleteRequests,
          pendingAccountDeleteRequestsSubAdmin: owner ? summary.pendingAccountDeleteRequestsSubAdmin : 0,
        },
      };
    },
  },
  {
    // GET /dashboard/get-dashboard (admin part). No permission check on the server.
    method: "GET",
    path: "/dashboard/get-dashboard",
    auth: [
      UserType.ADMIN,
      UserType.SUB_ADMIN,
      UserType.COMPANY,
      UserType.COMPANY_ROLE,
      UserType.SITE_MANAGEMENT,
      UserType.SITE_SUPERVISOR,
    ],
    handler(ctx) {
      if (isCompanySide(ctx.user)) return companyDashboard(ctx);
      const db = companyDb(ctx.db);
      const today = startOfToday();
      const isToday = (row) => Date.parse(row.createdAt) >= today;
      const companies = liveCompanies(db);
      // Sites and supervisors count only under active, not deleted companies.
      const activeIds = new Set(companies.filter((company) => company.isActive === 1).map((company) => company._id));
      const sites = db.sites.filter((site) => site.isDeleted === 0 && activeIds.has(site.companyId));
      const supervisors = db.siteSupervisors.filter((row) => row.isDeleted === 0 && activeIds.has(row.companyId));
      const guards = db.guards.filter(
        (guard) => guard.isDeleted === 0 && companies.some((company) => company._id === guard.companyId),
      );
      return {
        message: "dashboard.Data_fetched_successfully",
        data: {
          company: { totalCompanies: companies.length, todayCompanies: companies.filter(isToday).length },
          sites: {
            totalSites: sites.length,
            todaySites: sites.filter(isToday).length,
            totalSiteManagement: sites.length,
            todaySiteManagement: sites.filter(isToday).length,
            totalSiteSupervisors: supervisors.length,
            todaySiteSupervisors: supervisors.filter(isToday).length,
          },
          guard: {
            totalGuards: guards.length,
            todayGuards: guards.filter(isToday).length,
            activeGuards: guards.filter((guard) => guard.isActive === 1).length,
          },
          supportTicket: { pendingCompanySupportTickets: db.summary?.pendingAdminSupportTickets ?? 0 },
        },
      };
    },
  },
];

export default routes;
