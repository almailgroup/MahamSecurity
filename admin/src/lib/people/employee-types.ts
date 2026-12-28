import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

import { PERSON_NAME_PATTERN } from "./person-form";

/*
 * Employee types (inventory §4.6; backend guardTypeValidator / updateGuardTypeValidator):
 * - GET /gaurd/get-guard-types?page&limit&search&isActive → `[{ _id, title, isActive }]` + `meta`;
 * - POST /gaurd/add-guard-type { title } · PUT /gaurd/update-guard-type { _id, title };
 * - PATCH /gaurd/active-guard-types?guardTypeId= flips on/off · DELETE /gaurd/delete-guard-type { _id }.
 * The title is 5–50 characters. Adding also needs letters only (PERSON_NAME_PATTERN); editing has
 * no such rule on the server, so the form does not add one.
 */

export const TYPE_TITLE_MIN = 5;
export const TYPE_TITLE_MAX = 50;

export type EmployeeTypeRow = { id: string; title: string; active: boolean };

export function toEmployeeTypeRows(data: unknown): EmployeeTypeRow[] {
  return (Array.isArray(data) ? data : [])
    .filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
    .map((row) => ({
      id: typeof row._id === "string" ? row._id : "",
      title: typeof row.title === "string" ? row.title.trim() : "",
      active: Number(row.isActive) === 1,
    }))
    .filter((row) => row.id);
}

const message = (key: MessageKey) => ({ error: key });

export function employeeTypeSchema(mode: "add" | "edit") {
  const title = z
    .string()
    .trim()
    .min(1, message("companyPeople.types.errors.titleRequired"))
    .min(TYPE_TITLE_MIN, message("companyPeople.types.errors.titleLength"))
    .max(TYPE_TITLE_MAX, message("companyPeople.types.errors.titleLength"));
  return z.object({
    title: mode === "add" ? title.regex(PERSON_NAME_PATTERN, message("companyPeople.types.errors.titleLetters")) : title,
  });
}
