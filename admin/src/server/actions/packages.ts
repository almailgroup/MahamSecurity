"use server";

import { refresh } from "next/cache";

import { canAccess, type AccessRule } from "@/config/access";
import { packageAccess } from "@/config/company-access";
import type { MessageKey } from "@/i18n/types";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { packageSchema } from "@/lib/companies/schemas";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";

/*
 * Packages (inventory §5). Bodies are what the backend reads: add { title, amount, guardLimit,
 * siteLimit }; edit the same plus `packageId`. Fields the form does not have (interval and the two
 * switches) are left out, so the server keeps what it has (the old portal sent `interval: ""`).
 */

type Refusal = { ok: false; error: { kind: "signedOut" } | { kind: "permission" } };

async function sessionWith(rule: AccessRule): Promise<SessionData | Refusal> {
  const session = await readSessionUncached();
  if (!session) return { ok: false, error: { kind: "signedOut" } };
  if (!canAccess(viewerOf(session), rule)) return { ok: false, error: { kind: "permission" } };
  return session;
}

const refused = (value: SessionData | Refusal): value is Refusal => "ok" in value;

function check(input: unknown, t: (key: MessageKey) => string) {
  const values = record(record(input).values);
  // The browser sends what its own check made of the form (numbers), or the typed text.
  const raw = (value: unknown, max: number) =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : text(value, max);
  const checked = packageSchema.safeParse({
    title: text(values.title, 200),
    amount: raw(values.amount, 40),
    guardLimit: raw(values.guardLimit, 20),
    siteLimit: raw(values.siteLimit, 20),
  });
  if (checked.success) return checked.data;
  const fields: Record<string, string> = {};
  for (const issue of checked.error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !fields[field]) fields[field] = t(issue.message as MessageKey);
  }
  return failFields(fields);
}

/** POST /package/add-package. */
export async function addPackage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(packageAccess.add);
  if (refused(session)) return session;
  const values = check(input, t);
  if ("ok" in values) return values;
  const result = await actionApi("/package/add-package", { method: "POST", lang, body: values }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** PUT /package/update-package. */
export async function editPackage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(packageAccess.edit);
  if (refused(session)) return session;
  const packageId = text(record(input).id, 64);
  if (!isObjectId(packageId)) return failWith(t("packages.form.notFound"));
  const values = check(input, t);
  if ("ok" in values) return values;
  const result = await actionApi(
    "/package/update-package",
    { method: "PUT", lang, body: { packageId, ...values } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** DELETE /package/delete-package: a soft delete; companies on it keep it and its limits. */
export async function deletePackage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(packageAccess.remove);
  if (refused(session)) return session;
  const packageId = text(record(input).id, 64);
  if (!isObjectId(packageId)) return failWith(t("packages.form.notFound"));
  const result = await actionApi("/package/delete-package", { method: "DELETE", lang, query: { packageId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}
