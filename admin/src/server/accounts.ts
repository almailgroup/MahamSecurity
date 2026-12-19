import "server-only";

import { canAccess, type Viewer } from "@/config/access";
import { accountsAccess } from "@/config/accounts-access";
import { accountQuery, toAccountRows, type AccountFilters, type AccountRow } from "@/lib/accounts/accounts";
import { readMeta } from "@/lib/companies/list";

import { pageApi } from "./api/client";
import type { Paged } from "./companies";

/*
 * All accounts (Server Components only). GET /user/all-accounts is for the platform owner only
 * (JwtAuth([UserType.ADMIN])): the rule is checked here again before the backend is called.
 */

/** One page of the list, with the filters as the address has them. */
export async function loadAccountPage(filters: AccountFilters, viewer: Viewer): Promise<Paged<AccountRow>> {
  if (!canAccess(viewer, accountsAccess.list)) return { ok: false, error: { kind: "permission" } };
  const result = await pageApi<unknown>("/user/all-accounts", { query: accountQuery(filters) });
  if (!result.ok) return result;
  const rows = toAccountRows(result.data);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

/** How many accounts there are on the platform (no filters), or null when it could not be read. */
export async function loadAccountTotal(viewer: Viewer): Promise<number | null> {
  if (!canAccess(viewer, accountsAccess.list)) return null;
  const result = await pageApi<unknown>("/user/all-accounts", { query: { page: 1, limit: 1 } });
  if (!result.ok) return null;
  return readMeta(result.meta, { page: 1, limit: 1 }, toAccountRows(result.data).length).total;
}
