"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { toNamedChoices, type Choice } from "@/lib/people/person-details";
import { COMMON_GROUPS, commonBody, commonGroupSchema, employeeSettingsSchema, toCommonSettings, type CommonChanges, type CommonField, type CommonGroup } from "@/lib/setup/common";
import { companyProfileBody, companyProfileSchema, LOGO_KEY, LOGO_MAX_BYTES, LOGO_TYPES, OBJECT_ID, timeZoneList, toCompanyProfile } from "@/lib/setup/company-profile";
import { holidaySchema, toHolidays } from "@/lib/setup/holidays";
import { defaultsFrom, overrideFrom, selfieBody, selfieDefaultsSchema, selfieOverrideSchema, toSelfieSettings, type SelfieChange, type SelfieSettings } from "@/lib/setup/selfie";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { makeThumbnail } from "../people-helpers";
import type { SessionData } from "../session/types";
import { setupCall, setupSession } from "../setup-access";
import { fieldMessages } from "../team-access";
import { companyClock } from "../time/load";

/*
 * The settings tabs (inventory-company-people §7.2–7.5). Each Save sends one section; where the
 * server replaces everything at once (common settings, selfie reminders) the action reads the
 * stored values first and sends them back with the section's changes.
 */

/* ---------------------------------------------------------------------------------------------- */
/* Company profile                                                                                */
/* ---------------------------------------------------------------------------------------------- */

/** GET /countries/list-states?country_id= for the company's address. */
export async function loadProfileStates(countryId: unknown): Promise<ActionResult<Choice[]>> {
  if (typeof countryId !== "string" || !OBJECT_ID.test(countryId)) return ok([]);
  const result = await setupCall<unknown>("companyProfileEdit", "/countries/list-states", { query: { country_id: countryId } });
  return result.ok ? ok(toNamedChoices(result.data.data)) : result;
}

/** GET /countries/list-cities?state_id=. */
export async function loadProfileCities(stateId: unknown): Promise<ActionResult<Choice[]>> {
  if (typeof stateId !== "string" || !OBJECT_ID.test(stateId)) return ok([]);
  const result = await setupCall<unknown>("companyProfileEdit", "/countries/list-cities", { query: { state_id: stateId } });
  return result.ok ? ok(toNamedChoices(result.data.data)) : result;
}

/** Step 1 of the logo upload: a short-lived address for the browser (folder "logo", like the old form). */
export async function getLogoUploadTarget(input: unknown): Promise<ActionResult<{ url: string; fileKey: string }>> {
  const { lang, t } = await actionContext();
  const session = await setupSession("companyProfileEdit");
  if ("ok" in session) return session;
  const file = record(input);
  const fileType = text(file.fileType, 80);
  const fileSize = Number(file.fileSize);
  if (!(LOGO_TYPES as readonly string[]).includes(fileType)) return failWith(t("setup.profile.errors.logoType"));
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > LOGO_MAX_BYTES) return failWith(t("setup.profile.errors.logoSize"));
  const fileName = text(file.fileName, 200).replace(/[^\w.-]+/g, "_") || "logo.svg";
  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    { method: "POST", lang, body: { files: [{ fileType, fileSize, fileName, folderName: "logo" }] } },
    session,
  );
  if (!result.ok) return fail(result.error);
  const target = Array.isArray(result.data) ? result.data[0] : undefined;
  const url = typeof target?.url === "string" ? target.url : "";
  const fileKey = typeof target?.fileKey === "string" ? target.fileKey : "";
  if (!url || !LOGO_KEY.test(fileKey)) return fail({ kind: "network" });
  return ok({ url, fileKey });
}

/**
 * POST /company/create-company-settings. The time zone cannot change once it is set (the old
 * portal's rule; the server would allow it, see the report), so a stored zone is always kept.
 * `logo`: a new upload key, "" to remove it, or undefined to keep the stored one.
 */
export async function saveCompanyProfile(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await setupSession("companyProfileEdit");
  if ("ok" in session) return session;
  const raw = record(input);
  const checked = companyProfileSchema.safeParse(record(raw.values));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const names = record(raw.names);
  const place = { country: text(names.country, 50).trim(), state: text(names.state, 100).trim(), city: text(names.city, 100).trim() };
  if (place.country.length < 2) return failFields({ countryId: t("setup.profile.errors.country") });
  const current = await actionApi<unknown>("/company/get-company-settings", { lang }, session);
  if (!current.ok) return fail(current.error);
  const stored = toCompanyProfile(current.data);
  const values = { ...checked.data, zone: stored.zone || checked.data.zone };
  if (!timeZoneList().includes(values.zone) && values.zone !== stored.zone) return failFields({ zone: t("setup.profile.errors.zone") });
  let logo = stored.logo;
  if (raw.logo === "" || raw.logo === null) logo = "";
  else if (typeof raw.logo === "string") {
    if (!LOGO_KEY.test(raw.logo)) return failWith(t("setup.profile.errors.logoType"));
    logo = raw.logo;
    // The old form makes a small copy for lists; the logo itself stays as it is.
    await makeThumbnail(logo, session, lang);
  }
  const result = await setupCall("companyProfileEdit", "/company/create-company-settings", { method: "POST", body: companyProfileBody(values, place, stored, logo) }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.profile.saved"));
}

/* ---------------------------------------------------------------------------------------------- */
/* Common settings                                                                                */
/* ---------------------------------------------------------------------------------------------- */

async function storedCommon(lang: string, session: SessionData) {
  const current = await actionApi<unknown>("/setting/get-setting", { lang }, session);
  return current.ok ? ok(toCommonSettings(current.data)) : fail(current.error);
}

/** One number group of the common settings. */
export async function saveCommonGroup(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await setupSession("commonEdit");
  if ("ok" in session) return session;
  const raw = record(input);
  const group = text(raw.group, 20) as CommonGroup;
  if (!(group in COMMON_GROUPS)) return fail({ kind: "network" });
  const checked = commonGroupSchema(group).safeParse(record(raw.values));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const current = await storedCommon(lang, session);
  if (!current.ok) return current;
  const changes: CommonChanges = {};
  for (const [field, value] of Object.entries(checked.data)) changes[field as CommonField] = Number(value);
  const result = await setupCall("commonEdit", "/setting/add-update-setting", { method: "POST", body: commonBody(current.data, changes) }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.common.saved"));
}

/** The two switches for employees. A change of the asset return switch says who it applies to. */
export async function saveEmployeeSettings(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await setupSession("commonEdit");
  if ("ok" in session) return session;
  const checked = employeeSettingsSchema.safeParse(record(input));
  if (!checked.success) return fail({ kind: "network" });
  const current = await storedCommon(lang, session);
  if (!current.ok) return current;
  const changed = checked.data.assetReturn !== current.data.assetReturn;
  if (changed && !checked.data.applyTo) return failWith(t("setup.common.employees.applyToNeeded"));
  const changes: CommonChanges = {
    assetReturn: checked.data.assetReturn,
    leavePolicyVisible: checked.data.leavePolicyVisible,
    ...(changed ? { applyTo: checked.data.applyTo === "all" ? 1 : 0 } : {}),
  };
  const result = await setupCall("commonEdit", "/setting/add-update-setting", { method: "POST", body: commonBody(current.data, changes) }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.common.saved"));
}

/* ---------------------------------------------------------------------------------------------- */
/* Selfie reminders                                                                               */
/* ---------------------------------------------------------------------------------------------- */

type SelfieDone = "setup.selfie.saved" | "setup.selfie.siteRemoved" | "setup.selfie.allRemoved";

/**
 * Reads the stored settings, makes one change and sends everything back (the server replaces the
 * site list). `build` gets the stored settings, so a site keeps numbers it already had.
 */
async function saveSelfie(build: (settings: SelfieSettings) => SelfieChange, done: SelfieDone): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await setupSession("selfieEdit");
  if ("ok" in session) return session;
  const current = await actionApi<unknown>("/setting/selfie-reminder", { lang }, session);
  if (!current.ok) return fail(current.error);
  const settings = toSelfieSettings(current.data);
  const result = await setupCall("selfieEdit", "/setting/selfie-reminder", { method: "PUT", body: selfieBody(settings, build(settings)) }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, done === "setup.selfie.saved" ? result.data.message || t(done) : t(done));
}

/** The company's own selfie reminder settings (sites with their own are sent back unchanged). */
export async function saveSelfieDefaults(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const checked = selfieDefaultsSchema.safeParse(record(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  return saveSelfie((settings) => ({ defaults: defaultsFrom(checked.data, settings.defaults) }), "setup.selfie.saved");
}

/** Adds or changes one site's own settings. */
export async function saveSelfieSite(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const checked = selfieOverrideSchema.safeParse(record(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  return saveSelfie((settings) => {
    const stored = settings.overrides.find((entry) => entry.siteId === checked.data.siteId);
    return { site: overrideFrom(checked.data, stored) };
  }, "setup.selfie.saved");
}

/** The site goes back to the company's settings; `all` does that for every site. */
export async function removeSelfieSite(input: unknown): Promise<ActionResult> {
  const values = record(input);
  if (values.all === true) return saveSelfie(() => ({ removeAll: true }), "setup.selfie.allRemoved");
  const siteId = text(values.siteId, 64);
  if (!OBJECT_ID.test(siteId)) return fail({ kind: "network" });
  return saveSelfie(() => ({ removeSite: siteId }), "setup.selfie.siteRemoved");
}

/* ---------------------------------------------------------------------------------------------- */
/* Holidays                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/**
 * POST /holiday-setting/add-holiday-setting with one holiday. The server quietly skips a day that
 * already has a holiday, so the action looks first and says so.
 */
export async function addHoliday(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await setupSession("holidayEdit");
  if ("ok" in session) return session;
  const { zone, today } = companyClock(session);
  const checked = holidaySchema(today).safeParse(record(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const { title, day } = checked.data;
  const existing = await actionApi<unknown>("/holiday-setting/get-holiday-setting", { lang, query: { page: 1, limit: 50, startDate: day, endDate: day } }, session);
  if (!existing.ok) return fail(existing.error);
  const taken = toHolidays(existing.data, zone).find((holiday) => holiday.day === day);
  if (taken) return failFields({ day: t("setup.holidays.errors.taken", { title: taken.title }) });
  const result = await setupCall("holidayEdit", "/holiday-setting/add-holiday-setting", { method: "POST", body: { holidays: [{ title, date: day }], removeHolidays: [] } }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, t("setup.holidays.added", { title }));
}

export async function deleteHoliday(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.holidays.errors.notFound"));
  const result = await setupCall("holidayEdit", "/holiday-setting/add-holiday-setting", { method: "POST", body: { holidays: [], removeHolidays: [id] } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("setup.holidays.deleted"));
}
