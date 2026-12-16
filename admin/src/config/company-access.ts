import { allOf, featureAccess, pageAccess, type AccessRule } from "./access";

/**
 * Companies (§4): the server's route rules (routes/company/companyRouter.ts, guard/guardRoutes.ts,
 * site/siteRouter.ts). The platform owner passes every rule; a sub admin needs every key listed.
 */
export const companyAccess = {
  list: pageAccess.companies,
  add: allOf("company_list", "company_add"),
  /** Edit, renew package and turn on/off: PUT /company/update-company, PATCH /company/update-status. */
  edit: allOf("company_list", "company_update"),
  remove: allOf("company_list", "company_delete"),
  /** Changing the owner's password (Fact 13). */
  password: featureAccess.companyPassword,
  /** GET /gaurd/guard-list and /gaurd/get-guard-types with the company's id. */
  employees: allOf("company_list", "company_guard_list"),
  /** GET /gaurd/get-guard. */
  employee: allOf("company_list", "company_guard_list", "company_guard_view"),
  /** GET /site/site-list with the company's id. */
  sites: allOf("company_list", "company_site_list"),
  /** GET /site/get-site. */
  site: allOf("company_list", "company_site_list", "company_site_view"),
} as const satisfies Record<string, AccessRule>;

/** Packages (§5): routes/package/packageRouter.ts. */
export const packageAccess = {
  list: pageAccess.packages,
  add: allOf("package_list", "package_add"),
  edit: allOf("package_list", "package_update"),
  remove: allOf("package_list", "package_delete"),
} as const satisfies Record<string, AccessRule>;

/** Dashboard (§3). The server endpoints check no key; the old page showed its body only with `admin_dashboard`. */
export const dashboardAccess = {
  body: allOf("admin_dashboard"),
  companies: pageAccess.companies,
  support: pageAccess.support,
  deleteRequests: pageAccess.deleteRequests,
  sos: pageAccess.sos,
} as const satisfies Record<string, AccessRule>;
