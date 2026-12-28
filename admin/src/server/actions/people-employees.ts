"use server";

import { refresh } from "next/cache";

import { peopleAccess } from "@/config/company-people";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { ymdInZone, safeZone } from "@/lib/companies/dates";
import { isObjectId } from "@/lib/companies/list";
import { leaveOverrides, toPolicyPreview, type PolicyPreview } from "@/lib/people/leave";
import { toNamedChoices, type Choice } from "@/lib/people/person-details";
import {
  DOCUMENT_TYPES,
  DOCUMENTS_MAX,
  DOCUMENTS_MAX_BYTES,
  personBody,
  personFormSchema,
  PERSON_FIELD_NAMES,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  type PersonKind,
} from "@/lib/people/person-form";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { panelAllowedTo, refusedBy } from "../people";
import {
  currentActive,
  documentList,
  makeThumbnail,
  photoKey,
  placeNames,
  removedDocuments,
  renamed,
  withThumbnails,
} from "../people-helpers";
import type { SessionData } from "../session/types";
import { fieldMessages } from "../team-access";

/*
 * Employees and site supervisors share the form, the uploads and the place lists (batch C2,
 * inventory §4.1–4.5, §5.5). Each action checks the same rule as its button again, then the
 * backend checks it a third time.
 */

const today = (session: SessionData) => ymdInZone(new Date(), safeZone(session.user.attendanceTimezone));

/* ---------------------------------------------------------------------------------------------- */
/* Places and uploads (used by both forms)                                                        */
/* ---------------------------------------------------------------------------------------------- */

const formRule = { kind: "any", permissions: ["employee_add", "employee_update", "site_supervisor_add", "site_supervisor_update", "site_add", "site_update"] } as const;

/** GET /countries/list-states?country_id=. */
export async function loadStateChoices(countryId: unknown): Promise<ActionResult<Choice[]>> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(formRule);
  if (refusedBy(session)) return session;
  if (!isObjectId(countryId)) return ok([]);
  const result = await actionApi<unknown>("/countries/list-states", { lang, query: { country_id: countryId } }, session);
  return result.ok ? ok(toNamedChoices(result.data)) : fail(result.error);
}

/** GET /countries/list-cities?state_id=. */
export async function loadCityChoices(stateId: unknown): Promise<ActionResult<Choice[]>> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(formRule);
  if (refusedBy(session)) return session;
  if (!isObjectId(stateId)) return ok([]);
  const result = await actionApi<unknown>("/countries/list-cities", { lang, query: { state_id: stateId } }, session);
  return result.ok ? ok(toNamedChoices(result.data)) : fail(result.error);
}

/**
 * Step 1 of an upload: short-lived addresses for the browser (POST /upload/get-upload-signed-url),
 * folder "profile" for the photo and "document" for papers, like the old form.
 */
export async function getPersonUploadTargets(input: unknown): Promise<ActionResult<{ url: string; fileKey: string }[]>> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(formRule);
  if (refusedBy(session)) return session;
  const raw = record(input).files;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > DOCUMENTS_MAX + 1) return fail({ kind: "network" });
  const files = [];
  for (const entry of raw) {
    const file = record(entry);
    const folder = file.folder === "profile" ? "profile" : "document";
    const fileType = text(file.fileType, 80);
    const fileSize = Number(file.fileSize);
    const allowed: readonly string[] = folder === "profile" ? PHOTO_TYPES : DOCUMENT_TYPES;
    const max = folder === "profile" ? PHOTO_MAX_BYTES : DOCUMENTS_MAX_BYTES;
    if (!allowed.includes(fileType)) return failWith(t("companyPeople.form.errors.fileType"));
    if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > max) return failWith(t("companyPeople.form.errors.fileSize"));
    const fileName = text(file.fileName, 200).replace(/[^\w.-]+/g, "_") || "file";
    files.push({ fileType, fileSize, fileName, folderName: folder });
  }
  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    { method: "POST", lang, body: { files } },
    session,
  );
  if (!result.ok) return fail(result.error);
  const targets = (Array.isArray(result.data) ? result.data : []).map((entry) => ({
    url: typeof entry?.url === "string" ? entry.url : "",
    fileKey: typeof entry?.fileKey === "string" ? entry.fileKey : "",
  }));
  if (targets.length !== files.length || targets.some((entry) => !entry.url || !entry.fileKey)) return fail({ kind: "network" });
  return ok(targets);
}

/* ---------------------------------------------------------------------------------------------- */
/* Saving an employee or a site supervisor                                                        */
/* ---------------------------------------------------------------------------------------------- */

const paths = {
  employee: { add: "/gaurd/add-guard", edit: "/gaurd/update-guard", id: "guardId" },
  supervisor: { add: "/site-supervisor/add", edit: "/site-supervisor/update", id: "siteSupervisorId" },
} as const;

async function savePerson(kind: PersonKind, mode: "add" | "edit", input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const rule =
    kind === "employee"
      ? mode === "add"
        ? peopleAccess.employeeAdd
        : peopleAccess.employeeEdit
      : mode === "add"
        ? peopleAccess.supervisorAdd
        : peopleAccess.supervisorEdit;
  const session = await panelAllowedTo(rule);
  if (refusedBy(session)) return session;
  const values = record(record(input).values);
  const checked = personFormSchema(kind, mode, today(session)).safeParse(values);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const id = text(record(input).id, 64);
  if (mode === "edit" && !isObjectId(id)) return fail({ kind: "network" });

  const photo = photoKey(input);
  const documents = documentList(input);
  if (photo === "bad" || documents === "bad") return failWith(t("companyPeople.form.errors.uploadFailed"));
  if (typeof photo === "string") await makeThumbnail(photo, session, lang);
  const files = await withThumbnails(documents, session, lang);

  const body = personBody(kind, mode, checked.data, placeNames(input), {
    photo,
    documents: files,
    removeDocuments: removedDocuments(input),
  });
  if (mode === "edit") body[paths[kind].id] = id;
  const result = await actionApi(paths[kind][mode], { method: mode === "add" ? "POST" : "PUT", lang, body }, session);
  if (!result.ok) return fail(renamed(result.error, PERSON_FIELD_NAMES));
  refresh();
  return ok(null, result.message);
}

export async function addEmployee(input: unknown) {
  return savePerson("employee", "add", input);
}
export async function editEmployee(input: unknown) {
  return savePerson("employee", "edit", input);
}
export async function addSupervisor(input: unknown) {
  return savePerson("supervisor", "add", input);
}
export async function editSupervisor(input: unknown) {
  return savePerson("supervisor", "edit", input);
}

/* ---------------------------------------------------------------------------------------------- */
/* On, off and delete                                                                             */
/* ---------------------------------------------------------------------------------------------- */

const lifecycle = {
  employee: {
    list: "/gaurd/guard-list",
    status: (id: string) => ({ path: "/gaurd/guard-status", query: { guardId: id } }),
    remove: (id: string) => ({ path: "/gaurd/delete-guard", query: { guardId: id } }),
    edit: peopleAccess.employeeEdit,
    delete: peopleAccess.employeeDelete,
  },
  supervisor: {
    list: "/site-supervisor/list",
    status: (id: string) => ({ path: "/site-supervisor/status", query: { siteSupervisorId: id } }),
    remove: (id: string) => ({ path: "/site-supervisor/delete", query: { siteSupervisorId: id } }),
    edit: peopleAccess.supervisorEdit,
    delete: peopleAccess.supervisorDelete,
  },
} as const;

async function setActive(kind: PersonKind, input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const steps = lifecycle[kind];
  const session = await panelAllowedTo(steps.edit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const want = values.active === true;
  if (!isObjectId(id)) return fail({ kind: "network" });
  const now = await currentActive(steps.list, text(values.search, 100), id, session, lang);
  if (!now.ok) return now;
  if (now.data === null) return failWith(t("companyPeople.errors.gone"));
  if (now.data === want) return ok(null, want ? t("companyPeople.status.alreadyOn") : t("companyPeople.status.alreadyOff"));
  const call = steps.status(id);
  const result = await actionApi(call.path, { method: "PATCH", lang, query: call.query }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

async function remove(kind: PersonKind, input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const steps = lifecycle[kind];
  const session = await panelAllowedTo(steps.delete);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  const call = steps.remove(id);
  const result = await actionApi(call.path, { method: "DELETE", lang, query: call.query }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

export async function setEmployeeActive(input: unknown) {
  return setActive("employee", input);
}
export async function deleteEmployee(input: unknown) {
  return remove("employee", input);
}
export async function setSupervisorActive(input: unknown) {
  return setActive("supervisor", input);
}
export async function deleteSupervisor(input: unknown) {
  return remove("supervisor", input);
}

/** POST /gaurd/send-manual-notification { guardId }: reminds the employee about expired papers. */
export async function sendExpiryNotice(input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.expiryNotice);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  const result = await actionApi("/gaurd/send-manual-notification", { method: "POST", lang, body: { guardId: id } }, session);
  if (!result.ok) return fail(result.error);
  return ok(null, result.message);
}

/* ---------------------------------------------------------------------------------------------- */
/* Changing an employee's leave policy (3 steps, like the old edit page)                          */
/* ---------------------------------------------------------------------------------------------- */

/** Steps 1 and 2: may it change now (no pending leave), then what the new policy gives. */
export async function previewLeavePolicy(input: unknown): Promise<ActionResult<PolicyPreview>> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.employeeEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const policyId = text(values.policyId, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  if (!isObjectId(policyId)) return failFields({ policyId: t("companyPeople.leave.choosePolicy") });
  const can = await actionApi<{ canChange?: unknown }>(`/gaurd/${id}/leave-policy/can-change`, { lang }, session);
  if (!can.ok) return fail(can.error);
  // The server's `reason` is an untranslated key, so the sentence is ours.
  if (can.data?.canChange === false) return failWith(t("companyPeople.leave.blocked"));
  const preview = await actionApi<unknown>(`/gaurd/${id}/leave-policy/change`, { method: "PUT", lang, body: { newPolicyId: policyId } }, session);
  if (!preview.ok) return fail(preview.error);
  const shaped = toPolicyPreview(preview.data);
  return shaped ? ok(shaped) : fail({ kind: "network" });
}

/** Step 3: POST /gaurd/:id/leave-policy/confirm with any days the person lowered. */
export async function confirmLeavePolicy(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.employeeEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const policyId = text(values.policyId, 64);
  if (!isObjectId(id) || !isObjectId(policyId)) return fail({ kind: "network" });
  // The new policy's own days are read again here, so nobody can raise them past what it gives.
  const preview = await actionApi<unknown>(`/gaurd/${id}/leave-policy/change`, { method: "PUT", lang, body: { newPolicyId: policyId } }, session);
  if (!preview.ok) return fail(preview.error);
  const shaped = toPolicyPreview(preview.data);
  if (!shaped) return fail({ kind: "network" });
  const typed = Object.fromEntries(Object.entries(record(values.days)).map(([code, value]) => [code, text(value, 10)]));
  const overrides = leaveOverrides(shaped.next, typed);
  if (!overrides.ok) return failFields({ [`days-${overrides.code}`]: t("companyPeople.leave.daysRange") });
  const body: Record<string, unknown> = { newPolicyId: policyId };
  if (overrides.overrides.length > 0) body.leaveBalanceOverrides = overrides.overrides;
  const result = await actionApi(`/gaurd/${id}/leave-policy/confirm`, { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}
