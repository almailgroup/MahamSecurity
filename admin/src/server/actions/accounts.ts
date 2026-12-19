"use server";

import { accountsAccess } from "@/config/accounts-access";
import { accountQuery, readAccountFilters, toAccountRows, type AccountRow } from "@/lib/accounts/accounts";
import { accountsCsv, csvFileName, EXPORT_MAX_ROWS, EXPORT_PAGE_SIZE } from "@/lib/accounts/csv";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { readMeta } from "@/lib/companies/list";

import { actionContext, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import type { DownloadedFile } from "../api/download";
import type { SessionData } from "../session/types";
import { isRefused, sessionAllowedTo } from "../team-access";

export type AccountsFile = DownloadedFile & {
  /** Accounts in the file. */
  count: number;
  /** Accounts in the list as filtered; more than `count` when the file was cut at 5,000. */
  total: number;
};

/**
 * "Download list": the list as filtered now, as a CSV file made here from GET /user/all-accounts
 * (pages of 100, at most 5,000 rows). Platform owner only, checked again before every call.
 */
export async function downloadAccounts(input: unknown): Promise<ActionResult<AccountsFile>> {
  const { lang, t } = await actionContext();
  const allowed = await sessionAllowedTo(accountsAccess.download);
  if (isRefused(allowed)) return allowed;
  let session: SessionData = allowed;
  const values = record(input);
  const filters = readAccountFilters({
    search: text(values.search, 200),
    type: text(values.type, 40),
    status: text(values.status, 20),
    company: text(values.company, 40),
  });

  const rows: AccountRow[] = [];
  let total = 0;
  for (let page = 1; page <= Math.ceil(EXPORT_MAX_ROWS / EXPORT_PAGE_SIZE); page += 1) {
    const result = await actionApi<unknown>(
      "/user/all-accounts",
      { lang, query: accountQuery({ ...filters, page, limit: EXPORT_PAGE_SIZE }) },
      session,
    );
    if (!result.ok) return fail(result.error);
    if (result.session) session = result.session;
    const found = toAccountRows(result.data);
    rows.push(...found);
    total = Math.max(readMeta(result.meta, { page, limit: EXPORT_PAGE_SIZE }, rows.length).total, rows.length);
    if (found.length < EXPORT_PAGE_SIZE || rows.length >= total) break;
  }

  const kept = rows.slice(0, EXPORT_MAX_ROWS);
  const csv = accountsCsv(kept, t, { total });
  return ok({
    name: csvFileName(new Date()),
    type: "text/csv",
    base64: Buffer.from(csv, "utf8").toString("base64"),
    count: kept.length,
    total,
  });
}
