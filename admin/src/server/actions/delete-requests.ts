"use server";

import { refresh } from "next/cache";

import { allOf, canAccess, featureAccess, isOwner } from "@/config/access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId, readMeta } from "@/lib/team/list-params";
import { rejectSchema, RequestStatus } from "@/lib/team/delete-requests";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import { fieldMessages } from "../team-access";

/*
 * Account delete requests (inventory §7). The backend has no permission key here: the platform
 * owner decides company and sub admin requests, a sub admin company requests only, and nobody
 * their own request. The same rules are checked here before the call.
 */

/** POST /user/account-delete-request-approval-reject. */
export async function decideDeleteRequest(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const viewer = viewerOf(session);
  const values = record(input);
  const requestId = text(values.requestId, 64);
  const decision = values.decision === "approve" ? "approve" : values.decision === "reject" ? "reject" : null;
  const who = values.who === "sub-admin" ? "sub-admin" : "company";
  const name = text(values.name, 200);
  if (!isObjectId(requestId) || !decision) return fail({ kind: "network" });
  if (who === "sub-admin" && !canAccess(viewer, featureAccess.deleteRequestsSubAdmin)) return fail({ kind: "permission" });
  if (who === "company" && !canAccess(viewer, featureAccess.deleteRequestsCompany)) return fail({ kind: "permission" });
  if (text(values.userId, 64) === session.user.id) return failWith(t("deleteRequests.ownRequest"));

  let body: Record<string, unknown> = { requestId, status: RequestStatus.APPROVED };
  if (decision === "reject") {
    const checked = rejectSchema.safeParse({ reason: text(values.reason, 2000) });
    if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
    body = { requestId, status: RequestStatus.REJECTED, rejectReason: checked.data.reason };
  }

  const result = await actionApi("/user/account-delete-request-approval-reject", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  const done =
    decision === "reject"
      ? t("deleteRequests.done.rejected", { name })
      : who === "company"
        ? t("deleteRequests.done.approvedCompany", { name })
        : t("deleteRequests.done.approvedSubAdmin", { name });
  return ok(null, done);
}

export type CompanyImpact = { employees: number | null; sites: number | null };

/**
 * How many employee and site accounts a company has, for the approval question. Each number is
 * read only when the signed-in person may see that list; otherwise it is left out (null).
 */
export async function loadCompanyImpact(input: unknown): Promise<ActionResult<CompanyImpact>> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const viewer = viewerOf(session);
  const companyId = text(record(input).companyId, 64);
  if (!isObjectId(companyId)) return ok({ employees: null, sites: null });

  const total = async (path: string, allowed: boolean): Promise<number | null> => {
    if (!allowed) return null;
    const result = await actionApi<unknown>(path, { lang, query: { companyId, page: 1, limit: 1 } }, session);
    if (!result.ok) return null;
    const meta = readMeta(result.meta, { page: 1, limit: 1 }, -1);
    return meta.total >= 0 ? meta.total : null;
  };
  const owner = isOwner(viewer);
  const [employees, sites] = await Promise.all([
    // The server's rules for these two lists (guardRoutes.ts, siteRouter.ts).
    total("/gaurd/guard-list", owner || canAccess(viewer, allOf("company_list", "company_guard_list"))),
    total("/site/site-list", owner || canAccess(viewer, allOf("company_list", "company_site_list"))),
  ]);
  return ok({ employees, sites });
}
