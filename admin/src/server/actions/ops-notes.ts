"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { documentBody, OBJECT_ID, readUploaded } from "@/lib/ops/common";
import { noteSchema } from "@/lib/ops/notes";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { opsApi, opsSession, refused } from "../ops/access";
import { fieldMessages } from "../team-access";

/*
 * Notes (inventory-company-ops §4.1). The backend has no permission check on notes: staff need
 * employee_list_notes here, as in the old portal. The backend changes only the writer's own notes.
 */

/** POST /note/note-add-update: a new note, or changes to one's own (the files sent are all it keeps). */
export async function saveNote(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (id && !OBJECT_ID.test(id)) return failWith(t("ops.notes.notFound"));
  const access = await opsSession("notes");
  if (refused(access)) return access;
  const checked = noteSchema.safeParse({ title: text(values.title, 400), description: text(values.description, 4000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const title = checked.data.title.trim();
  const result = await opsApi(access, "/note/note-add-update", {
    method: "POST",
    body: { ...(id ? { noteId: id } : {}), title, description: checked.data.description.trim(), document: files.map(documentBody) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(id ? "ops.notes.saved" : "ops.notes.added", { name: title }));
}

/** DELETE /note/delete-note: one's own note. */
export async function deleteNote(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.notes.notFound"));
  const access = await opsSession("notes");
  if (refused(access)) return access;
  const result = await opsApi(access, "/note/delete-note", { method: "DELETE", query: { noteId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.notes.deleted", { name: text(values.title, 400) }));
}
