"use server";

import { refresh } from "next/cache";

import { canAccess, type AccessRule } from "@/config/access";
import { incidentTypeAccess } from "@/config/content-access";
import type { MessageKey } from "@/i18n/types";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { checkIncidentType, incidentFieldOf, INCIDENT_NAME } from "@/lib/content/incident-types";
import { CONTENT_LANGS, cleanLangText } from "@/lib/content/languages";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";

/* Incident types (inventory §9): add, edit and turn on or off. The server has no delete. */

type Refusal = { ok: false; error: { kind: "signedOut" } | { kind: "permission" } };

async function sessionWith(rule: AccessRule): Promise<SessionData | Refusal> {
  const session = await readSessionUncached();
  if (!session) return { ok: false, error: { kind: "signedOut" } };
  if (!canAccess(viewerOf(session), rule)) return { ok: false, error: { kind: "permission" } };
  return session;
}

const refused = (value: SessionData | Refusal): value is Refusal => "ok" in value;

/** POST /incident-types (no id) or PUT /incident-types (with `_id`), body `title { en, hi, ar, ur }`. */
export async function saveIncidentType(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const id = text(record(input).id, 64);
  const editing = Boolean(id);
  const session = await sessionWith(editing ? incidentTypeAccess.edit : incidentTypeAccess.add);
  if (refused(session)) return session;
  if (editing && !isObjectId(id)) return fail({ kind: "network" });
  const name = cleanLangText(record(input).name, INCIDENT_NAME.max + 20);
  const problems = checkIncidentType(name);
  if (Object.keys(problems).length > 0) {
    return failFields(Object.fromEntries(Object.entries(problems).map(([field, key]) => [field, t(key as MessageKey)])));
  }
  const title = Object.fromEntries(CONTENT_LANGS.map((code) => [code, name[code]]));
  const result = await actionApi(
    "/incident-types",
    { method: editing ? "PUT" : "POST", lang, body: editing ? { _id: id, title } : { title } },
    session,
  );
  if (!result.ok) {
    if (result.error.kind === "fields") {
      return failFields(
        Object.fromEntries(Object.entries(result.error.fields).map(([field, message]) => [incidentFieldOf(field), message])),
      );
    }
    return fail(result.error);
  }
  refresh();
  return ok(null, result.message || t(editing ? "incidentTypes.form.updated" : "incidentTypes.form.added"));
}

/** PATCH /incident-types/status?typeId=: flips on and off. A type that reports use cannot be turned off. */
export async function toggleIncidentType(input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await sessionWith(incidentTypeAccess.edit);
  if (refused(session)) return session;
  const typeId = text(record(input).id, 64);
  if (!isObjectId(typeId)) return fail({ kind: "network" });
  const result = await actionApi("/incident-types/status", { method: "PATCH", lang, query: { typeId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}
