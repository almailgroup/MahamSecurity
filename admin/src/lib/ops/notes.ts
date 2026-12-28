/**
 * Notes (inventory-company-ops §4.1): short records with a title, text and files. Each account
 * writes its own; the company also reads those written at its sites. One list with "Written by".
 */
import { z } from "zod";

import { cleanSearch, firstParam, readLimit, readPage } from "@/lib/companies/list";
import { searchPattern } from "@/lib/team/list-params";
import type { MessageKey } from "@/i18n/types";
import { idOf, instant, num, obj, str } from "@/lib/time/read";

import { person, toFiles, type OpsFile, type Ref } from "./common";

/** The writer's account type the server filters on (`userType`). */
export const WRITERS = { company: 3, site: 6, supervisor: 8, employee: 5 } as const;
export type Writer = keyof typeof WRITERS;
/** Company panel: every writer; Site panel: itself, its supervisors and its employees. */
export const writersFor = (panel: "company" | "site"): Writer[] => (panel === "company" ? ["company", "site", "supervisor", "employee"] : ["site", "supervisor", "employee"]);

export type Note = { id: string; title: string; description: string; writer: Ref | null; writerType: number; site: string; createdAt: string; files: OpsFile[] };

export function toNote(value: unknown, imageBase: string): Note {
  const row = obj(value);
  const writer = person(row.createdBy) ?? (str(row.createdByName) ? { id: str(row.createdBy), name: str(row.createdByName) } : null);
  return {
    id: idOf(row),
    title: str(row.title),
    description: str(row.description),
    writer,
    writerType: num(row.createdByType) ?? 0,
    site: str(row.siteName),
    createdAt: instant(row.createdAt),
    files: toFiles(row.document, imageBase),
  };
}

export type NoteFilters = { page: number; limit: number; writer: Writer; search: string };

export function readNoteFilters(params: Record<string, string | string[] | undefined>, panel: "company" | "site"): NoteFilters {
  const pick = (name: string) => String(firstParam(params[name]) ?? "");
  const writer = pick("writer") as Writer;
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    writer: writersFor(panel).includes(writer) ? writer : panel === "company" ? "company" : "site",
    search: cleanSearch(pick("search")),
  };
}

export const noteQuery = (filters: NoteFilters) => ({
  page: filters.page,
  limit: filters.limit,
  userType: WRITERS[filters.writer],
  search: filters.search ? searchPattern(filters.search) : undefined,
});

/** The writer's own notes can be changed: the company (owner and staff) writes as "company", site management as "site". */
export const canWriteHere = (filters: NoteFilters, panel: "company" | "site") => (panel === "company" ? filters.writer === "company" : filters.writer === "site");

export const TITLE_MIN = 2;
export const TITLE_MAX = 200;
export const TEXT_MIN = 5;
export const TEXT_MAX = 2000;

const text = z.string().optional().default("");
const issue = (ctx: z.RefinementCtx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", path: [path], message });

/** The old portal's limits (stricter than the server's 1–255 title and optional text). */
export const noteSchema = z
  .object({ title: text, description: text })
  .superRefine((value, ctx) => {
    const title = value.title.trim();
    if (!title) issue(ctx, "title", "ops.notes.errors.title");
    else if (title.length < TITLE_MIN || title.length > TITLE_MAX) issue(ctx, "title", "ops.notes.errors.titleLength");
    const description = value.description.trim();
    if (!description) issue(ctx, "description", "ops.notes.errors.description");
    else if (description.length < TEXT_MIN || description.length > TEXT_MAX) issue(ctx, "description", "ops.notes.errors.descriptionLength");
  });
