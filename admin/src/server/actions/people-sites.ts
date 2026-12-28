"use server";

import { refresh } from "next/cache";

import { peopleAccess } from "@/config/company-people";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { qrPicture, type QrPicture } from "@/lib/people/qr";
import { siteBody, siteFormSchema, SITE_FIELD_NAMES } from "@/lib/people/sites";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { panelAllowedTo, refusedBy } from "../people";
import { currentActive, renamed } from "../people-helpers";
import { fieldMessages } from "../team-access";

/*
 * Sites: the site management accounts with their address, map point, radius and QR code
 * (inventory §5.1–5.3). The status endpoint flips the state, so it is read first.
 */

async function saveSite(mode: "add" | "edit", input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(mode === "add" ? peopleAccess.siteAdd : peopleAccess.siteEdit);
  if (refusedBy(session)) return session;
  const checked = siteFormSchema(mode).safeParse(record(record(input).values));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const id = text(record(input).id, 64);
  if (mode === "edit" && !isObjectId(id)) return fail({ kind: "network" });
  const places = record(record(input).places);
  const body = siteBody(
    mode,
    checked.data,
    { country: text(places.country, 50), state: text(places.state, 100), city: text(places.city, 100) },
    id,
  );
  const result = await actionApi(mode === "add" ? "/site/add-site" : "/site/update-site", { method: mode === "add" ? "POST" : "PUT", lang, body }, session);
  if (!result.ok) return fail(renamed(result.error, SITE_FIELD_NAMES));
  refresh();
  return ok(null, result.message);
}

export async function addSite(input: unknown) {
  return saveSite("add", input);
}

export async function editSite(input: unknown) {
  return saveSite("edit", input);
}

/** PATCH /site/site-status?siteId= (flips): only when the state differs from the one asked for. */
export async function setSiteActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.siteEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const want = values.active === true;
  if (!isObjectId(id)) return fail({ kind: "network" });
  const now = await currentActive("/site/site-list", text(values.search, 100), id, session, lang);
  if (!now.ok) return now;
  if (now.data === null) return failWith(t("companyPeople.errors.gone"));
  if (now.data === want) return ok(null, want ? t("companyPeople.status.alreadyOn") : t("companyPeople.status.alreadyOff"));
  const result = await actionApi("/site/site-status", { method: "PATCH", lang, query: { siteId: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** DELETE /site/delete-site?siteId= (refused by the server while people or schedules use it). */
export async function deleteSite(input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.siteDelete);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  const result = await actionApi("/site/delete-site", { method: "DELETE", lang, query: { siteId: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

function pictureFrom(data: unknown): QrPicture | null {
  const key = typeof data === "object" && data !== null ? (data as { qrKey?: unknown }).qrKey : null;
  return typeof key === "string" ? qrPicture(key) : null;
}

/** POST /site/regenerate-qr { siteId }: a new QR code; the old one stops working. */
export async function regenerateSiteQr(input: unknown): Promise<ActionResult<{ picture: QrPicture | null; generatedAt: string }>> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.siteQr);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  const result = await actionApi<{ generatedAt?: unknown }>("/site/regenerate-qr", { method: "POST", lang, body: { siteId: id } }, session);
  if (!result.ok) return fail(result.error);
  return ok(
    { picture: pictureFrom(result.data), generatedAt: typeof result.data?.generatedAt === "string" ? result.data.generatedAt : "" },
    result.message,
  );
}

/** POST /site/my-qr (site management only): a new QR code for the signed-in site. */
export async function regenerateMyQr(): Promise<ActionResult<{ picture: QrPicture | null; generatedAt: string }>> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo({ kind: "everyone" }, "site");
  if (refusedBy(session)) return session;
  const result = await actionApi<{ generatedAt?: unknown }>("/site/my-qr", { method: "POST", lang }, session);
  if (!result.ok) return fail(result.error);
  return ok(
    { picture: pictureFrom(result.data), generatedAt: typeof result.data?.generatedAt === "string" ? result.data.generatedAt : "" },
    result.message,
  );
}
