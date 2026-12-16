/**
 * Incident types (inventory §9, backend incidentType): the kinds of incident people choose when
 * they file a report. A name in each of the four languages, on or off. There is no delete.
 */
import type { MessageKey } from "@/i18n/types";

import { CONTENT_LANGS, readLangText, type LangText } from "./languages";

/** createIncidentTypeValidator: 2–50 characters of letters, digits, spaces, `.`, `-` and `_`. */
export const INCIDENT_NAME = { min: 2, max: 50 } as const;
const ALLOWED = /^[\p{L}\p{N} .\-_]+$/u;
/** Vowel signs and other marks (Hindi ि ी े, Arabic ً ّ): the server's rule refuses them, so say so plainly. */
const MARK = /\p{M}/u;

export type IncidentType = { id: string; name: LangText; active: boolean };

export function toIncidentType(row: unknown): IncidentType {
  const record = (typeof row === "object" && row !== null ? row : {}) as Record<string, unknown>;
  return {
    id: typeof record._id === "string" ? record._id : "",
    name: readLangText(record.title),
    active: Number(record.isActive ?? 1) === 1,
  };
}

/** Fields: `name.<lang>`; every language is required. */
export function checkIncidentType(name: LangText): Partial<Record<string, MessageKey>> {
  const errors: Partial<Record<string, MessageKey>> = {};
  for (const lang of CONTENT_LANGS) {
    const value = (name[lang] ?? "").trim();
    if (!value) errors[`name.${lang}`] = "incidentTypes.errors.required";
    else if (value.length < INCIDENT_NAME.min) errors[`name.${lang}`] = "incidentTypes.errors.short";
    else if (value.length > INCIDENT_NAME.max) errors[`name.${lang}`] = "incidentTypes.errors.long";
    else if (MARK.test(value)) errors[`name.${lang}`] = "incidentTypes.errors.marks";
    else if (!ALLOWED.test(value)) errors[`name.${lang}`] = "incidentTypes.errors.characters";
  }
  return errors;
}

/**
 * The server answers a 422 with paths like `title.en` (or `en` from the add check). The form calls
 * the fields `name.<lang>`.
 */
export function incidentFieldOf(path: string): string {
  const lang = path.split(".").pop() ?? "";
  return (CONTENT_LANGS as readonly string[]).includes(lang) ? `name.${lang}` : path;
}
