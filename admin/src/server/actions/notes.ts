"use server";

import { refresh } from "next/cache";

import { notesAccess } from "@/config/comms-access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { noteSchema } from "@/lib/notes/notes";
import { isObjectId } from "@/lib/team/list-params";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { fieldMessages, isRefused, renameFields, sessionAllowedTo } from "../team-access";
import { isolate } from "@/lib/comms/bidi";

/*
 * Notes (routes/note/noteRoutes.ts). The server has no permission key here and lets each person
 * change only the notes they wrote; the screen offers Edit and Delete on those only.
 */

/** POST /note/note-add-update: a new note, or (with `noteId`) changes to your own note. */
export async function saveNote(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo(notesAccess.team);
  if (isRefused(session)) return session;
  const values = record(input);
  const noteId = text(values.noteId, 64);
  if (noteId && !isObjectId(noteId)) return fail({ kind: "network" });
  const checked = noteSchema.safeParse({
    title: text(values.title, 1000),
    description: text(values.description, 5000),
    files: (Array.isArray(values.files) ? values.files : []).slice(0, 10).map((entry) => {
      const file = record(entry);
      return { name: text(file.name, 200), key: text(file.key, 300), type: text(file.type, 100), size: Number(file.size) || 0 };
    }),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const body = {
    ...(noteId ? { noteId } : {}),
    title: checked.data.title,
    description: checked.data.description,
    // An empty list on an edit removes every file, as the old form did.
    document: checked.data.files.map((file) => ({ name: file.name, path: file.key, type: file.type, size: file.size, thumbnail: "" })),
  };
  const result = await actionApi("/note/note-add-update", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(renameFields(result.error, { document: "files" }));
  refresh();
  return ok(null, noteId ? t("notes.saved", { title: isolate(checked.data.title, lang) }) : t("notes.added", { title: isolate(checked.data.title, lang) }));
}

/** DELETE /note/delete-note?noteId=: your own note. */
export async function deleteNote(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo(notesAccess.team);
  if (isRefused(session)) return session;
  const values = record(input);
  const noteId = text(values.noteId, 64);
  if (!isObjectId(noteId)) return fail({ kind: "network" });
  const result = await actionApi("/note/delete-note", { method: "DELETE", lang, query: { noteId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("notes.deleted", { title: isolate(text(values.title, 300), lang) }));
}
