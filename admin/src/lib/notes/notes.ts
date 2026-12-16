/**
 * Notes (inventory-admin-comms §4): rows of GET /note/get-notes, the "Written by" views and the
 * note form's rules (the old form's limits; the server allows a title of 1–255 and no description).
 */
import { z } from "zod";

import { first, readListParams, type SearchParams } from "@/lib/team/list-params";

export const TITLE_MIN = 2;
export const TITLE_MAX = 200;
export const DESCRIPTION_MIN = 5;
export const DESCRIPTION_MAX = 2000;
export const FILES_MAX = 5;

/** The views, by who wrote the notes, with the backend's `userType` filter. */
export const noteViews = ["owner", "subAdmins", "companies", "sites", "supervisors", "employees"] as const;
export type NoteView = (typeof noteViews)[number];
export const viewUserType: Record<NoteView, number> = {
  owner: 1,
  subAdmins: 2,
  companies: 3,
  sites: 6,
  supervisors: 8,
  employees: 5,
};
/** The admin team's own notes; the others need `admin_employee_list_notes` (menu row 10b). */
export const teamViews: readonly NoteView[] = ["owner", "subAdmins"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

export type NoteFile = { name: string; key: string; type: string; size: number };

export type Note = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  writerId: string;
  writer: string;
  writerType: number;
  company: string;
  site: string;
  files: NoteFile[];
};

export function toNote(value: unknown): Note | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  const createdBy = isRecord(value.createdBy) ? value.createdBy : {};
  const writerType = Number(value.createdByType) || Number(createdBy.userType) || 0;
  const writer =
    (writerType === 5 ? str(value.guardName) : "") ||
    str(value.createdByName) ||
    str(createdBy.name) ||
    (writerType === 1 || writerType === 2 ? str(value.adminName) : "");
  const files = (Array.isArray(value.document) ? value.document : []).flatMap((entry): NoteFile[] => {
    if (!isRecord(entry)) return [];
    const key = str(entry.fileUrl) || str(entry.path) || str(entry.url);
    if (!key) return [];
    return [{ name: str(entry.name) || key.slice(key.lastIndexOf("/") + 1), key, type: str(entry.fileType) || str(entry.type), size: Number(entry.fileSize ?? entry.size) || 0 }];
  });
  return {
    id,
    title: str(value.title).trim(),
    description: str(value.description),
    createdAt: str(value.createdAt) || str(value.date),
    writerId: str(createdBy._id) || str(value.createdBy),
    writer: writer.trim(),
    writerType,
    company: (writerType === 3 || writerType === 4 ? "" : str(value.companyName)).trim(),
    site: str(value.siteName).trim(),
    files,
  };
}

export function toNotes(value: unknown): Note[] {
  return (Array.isArray(value) ? value : []).map(toNote).filter((note): note is Note => note !== null);
}

export type NoteFilters = { view: NoteView; search: string; page: number; limit: number };

export function readNoteFilters(params: SearchParams, fallback: NoteView): NoteFilters {
  const { page, limit, search } = readListParams(params);
  const asked = first(params.by);
  return {
    view: (noteViews as readonly string[]).includes(asked) ? (asked as NoteView) : fallback,
    search,
    page,
    limit,
  };
}

/** Where the signed-in person's own notes are listed. */
export const ownView = (userType: number): NoteView => (userType === 2 ? "subAdmins" : "owner");

export const noteSchema = z.object({
  title: z.string().trim().min(1, "notes.errors.titleRequired").min(TITLE_MIN, "notes.errors.titleShort").max(TITLE_MAX, "notes.errors.titleLong"),
  description: z
    .string()
    .trim()
    .min(1, "notes.errors.descriptionRequired")
    .min(DESCRIPTION_MIN, "notes.errors.descriptionShort")
    .max(DESCRIPTION_MAX, "notes.errors.descriptionLong"),
  files: z
    .array(z.object({ name: z.string().max(200), key: z.string().min(1).max(300), type: z.string().max(100), size: z.number().min(0) }))
    .max(FILES_MAX, "notes.errors.tooManyFiles"),
});

export type NoteInput = z.infer<typeof noteSchema>;
