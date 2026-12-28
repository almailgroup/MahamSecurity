import "server-only";

import type { MessageKey } from "@/i18n/types";
import { fail, ok, type ActionError, type ActionResult } from "@/lib/action-result";
import { escapeSearch } from "@/lib/companies/list";
import { DOCUMENT_TYPES, DOCUMENTS_MAX, DOCUMENTS_MAX_BYTES, type UploadedDocument } from "@/lib/people/person-form";

import { record, text } from "./action-helpers";
import { actionApi } from "./api/client";
import type { SessionData } from "./session/types";

/*
 * Shared steps of the people and sites Server Actions (batch C2): reading a record's on/off state
 * before a toggle endpoint flips it, the uploaded files' keys, and 422 field names.
 */

const PHOTO_KEY = /^profile\/[\w.-]{1,200}$/;
const DOCUMENT_KEY = /^document\/[\w.-]{1,200}$/;

/**
 * The backend's status endpoints FLIP the state (PATCH guard-status, site-status, …). So the
 * action first reads the row from its list (searched by a unique value) and only flips when the
 * state differs from what the person asked for. `null`: the row is not in the list any more.
 */
export async function currentActive(
  path: string,
  search: string,
  id: string,
  session: SessionData,
  lang: string,
  extra: Record<string, string | number> = {},
): Promise<ActionResult<boolean | null>> {
  const result = await actionApi<unknown>(
    path,
    { lang, query: { page: 1, limit: 50, search: search ? escapeSearch(search.trim()) : undefined, ...extra } },
    session,
  );
  if (!result.ok) return fail(result.error);
  const rows = Array.isArray(result.data) ? result.data : [];
  const row = rows.find(
    (entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null && (entry as { _id?: unknown })._id === id,
  );
  if (!row) return ok(null);
  const value = "isActive" in row ? row.isActive : row.status;
  return ok(Number(value) === 1);
}

/** A photo key from the browser: `undefined` keeps the photo, `null` removes it, "bad" is refused. */
export function photoKey(input: unknown): string | null | undefined | "bad" {
  const value = record(input).photo;
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const key = text(value, 250);
  return PHOTO_KEY.test(key) ? key : "bad";
}

/** New documents from the browser, checked against the old portal's limits. */
export function documentList(input: unknown): UploadedDocument[] | "bad" {
  const raw = record(input).documents;
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > DOCUMENTS_MAX) return "bad";
  const files: UploadedDocument[] = [];
  let total = 0;
  for (const entry of raw) {
    const item = record(entry);
    const path = text(item.path, 250);
    const type = text(item.type, 80);
    const size = Number(item.size);
    if (!DOCUMENT_KEY.test(path) || !(DOCUMENT_TYPES as readonly string[]).includes(type)) return "bad";
    if (!Number.isFinite(size) || size <= 0 || size > DOCUMENTS_MAX_BYTES) return "bad";
    total += size;
    files.push({ name: text(item.name, 200).replace(/[\u0000-\u001f]/g, "") || path.split("/").pop() || "file", path, type, size, thumbnail: null });
  }
  return total > DOCUMENTS_MAX_BYTES ? "bad" : files;
}

/** Ids of stored documents to remove (edit only). */
export function removedDocuments(input: unknown): string[] {
  const raw = record(input).removeDocuments;
  return Array.isArray(raw) ? raw.map((entry) => text(entry, 64)).filter((entry) => /^[a-f0-9]{24}$/i.test(entry)) : [];
}

/** POST /upload/generate-s3-thumbnail for a photo or picture; the thumbnail key, or null. */
export async function makeThumbnail(key: string, session: SessionData, lang: string): Promise<string | null> {
  const result = await actionApi<{ thumbnailKey?: unknown }>("/upload/generate-s3-thumbnail", { method: "POST", lang, body: { s3Key: key } }, session);
  return result.ok && typeof result.data?.thumbnailKey === "string" ? result.data.thumbnailKey : null;
}

/** Thumbnails for the pictures among new documents (PDFs have none), like the old form. */
export async function withThumbnails(files: UploadedDocument[], session: SessionData, lang: string): Promise<UploadedDocument[]> {
  return Promise.all(
    files.map(async (file) => (file.type.startsWith("image/") ? { ...file, thumbnail: await makeThumbnail(file.path, session, lang) } : file)),
  );
}

/** A 422 from the backend names its own fields; the form's fields have other names. */
export function renamed(error: ActionError, names: Record<string, string>): ActionError {
  if (error.kind !== "fields") return error;
  const fields: Record<string, string> = {};
  for (const [field, message] of Object.entries(error.fields)) fields[names[field] ?? field] = message;
  return { kind: "fields", fields };
}

/** The form's place names, sent by the browser with the ids (the server stores both). */
export function placeNames(input: unknown): {
  country: string;
  state: string;
  city: string;
  presentCountry: string;
  presentState: string;
  presentCity: string;
} {
  const places = record(record(input).places);
  return {
    country: text(places.country, 50),
    state: text(places.state, 100),
    city: text(places.city, 100),
    presentCountry: text(places.presentCountry, 100),
    presentState: text(places.presentState, 100),
    presentCity: text(places.presentCity, 100),
  };
}

export type KeyOf = MessageKey;
