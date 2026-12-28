"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { deleteRefuseSchema, profileRefuseSchema } from "@/lib/setup/requests";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { setupCall } from "../setup-access";
import { fieldMessages } from "../team-access";

/*
 * Approving and refusing the people's requests (inventory-company-people §4.8, §4.9). Approving a
 * delete request deletes the account (the server's softDeleteAccountDeleteTarget). Each action
 * checks the same rule as its button again; the server checks a third time and refuses requests
 * that are not the company's to decide (own request, site step not done, already decided).
 */

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** POST /user/account-delete-request-approval-reject `{ requestId, status: 2 | 3, rejectReason }`. */
export async function decideDeleteRequest(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.requests.errors.notFound"));
  const approve = values.decision === "approve";
  let rejectReason = "";
  if (!approve) {
    const checked = deleteRefuseSchema.safeParse({ rejectReason: text(values.rejectReason, 600) });
    if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
    rejectReason = checked.data.rejectReason;
  }
  const result = await setupCall("deleteDecide", "/user/account-delete-request-approval-reject", {
    method: "POST",
    body: { requestId: id, status: approve ? 2 : 3, ...(approve ? {} : { rejectReason }) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || (approve ? t("setup.deleteRequests.approved") : t("setup.deleteRequests.refused")));
}

/** PUT /profile-update-requests/:id/action `{ action: 1 approve | 2 refuse, rejectionReason }`. */
export async function decideProfileRequest(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.requests.errors.notFound"));
  const approve = values.decision === "approve";
  let rejectionReason = "";
  if (!approve) {
    const checked = profileRefuseSchema.safeParse({ rejectionReason: text(values.rejectionReason, 600) });
    if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
    rejectionReason = checked.data.rejectionReason;
  }
  const result = await setupCall("profileDecide", `/profile-update-requests/${id}/action`, {
    method: "PUT",
    body: { action: approve ? 1 : 2, ...(approve ? {} : { rejectionReason }) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || (approve ? t("setup.profileRequests.approved") : t("setup.profileRequests.refused")));
}
