import { pageAccess, type AccessRule } from "./access";

/**
 * All accounts (backend routes/user/profileRoutes.ts, GET /user/all-accounts with
 * JwtAuth([UserType.ADMIN])): the platform owner only; a sub admin never, whatever their role.
 */
export const accountsAccess = {
  list: pageAccess.accounts,
  /** "Download list": the same endpoint, page after page. */
  download: pageAccess.accounts,
  /** Delete on a row: DELETE /user/all-accounts/delete and, for company owners, /company/delete-company. */
  remove: pageAccess.accounts,
} as const satisfies Record<string, AccessRule>;
