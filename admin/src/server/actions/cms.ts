"use server";

import { refresh } from "next/cache";

import { cmsAccess } from "@/config/content-access";
import type { MessageKey } from "@/i18n/types";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { checkCms, cmsPage } from "@/lib/content/cms";
import { CONTENT_LANGS, cleanLangText } from "@/lib/content/languages";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { commsAllowed } from "../comms-access";
import { readSessionUncached } from "../session/store";

/** Generous: the limit is on the words (5000 characters), pictures can make the HTML large. */
const HTML_MAX = 2_000_000;

/** POST /cms/add-cms `{ type, descriptions: { en, ar, hi, ur } }`: one page, all four languages. */
export async function saveCmsPage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  // Admin by its rule; a company owner or staff member (C6) writes the company's own pages.
  if (!commsAllowed(viewerOf(session), cmsAccess.edit, "cmsEdit")) return fail({ kind: "permission" });
  const page = cmsPage(text(record(input).slug, 20));
  if (!page) return fail({ kind: "network" });
  const descriptions = cleanLangText(record(input).text, HTML_MAX);
  const problems = checkCms(descriptions);
  if (Object.keys(problems).length > 0) {
    return failFields(Object.fromEntries(Object.entries(problems).map(([field, key]) => [field, t(key as MessageKey)])));
  }
  const result = await actionApi(
    "/cms/add-cms",
    { method: "POST", lang, body: { type: page.type, descriptions: Object.fromEntries(CONTENT_LANGS.map((code) => [code, descriptions[code]])) } },
    session,
  );
  if (!result.ok) {
    // 422 paths are `descriptions.<lang>`; the form names them `text.<lang>`.
    if (result.error.kind === "fields") {
      const fields = Object.fromEntries(
        Object.entries(result.error.fields).map(([field, message]) => [`text.${field.split(".").pop()}`, message]),
      );
      return failFields(fields);
    }
    return fail(result.error);
  }
  refresh();
  return ok(null, t("cms.editor.saved", { name: t(`cms.names.${page.slug}`) }));
}
