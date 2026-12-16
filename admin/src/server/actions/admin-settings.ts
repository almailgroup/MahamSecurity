"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { minutesOf, settingIds, settingLimits, settingsSchema, type SettingId } from "@/lib/team/admin-settings";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { fieldMessages, isRefused, renameFields, sessionAllowedTo } from "../team-access";

/** The server's field names → the form's. */
const formNames: Record<string, SettingId> = Object.fromEntries(
  settingIds.map((setting) => [settingLimits[setting].field, setting]),
) as Record<string, SettingId>;

/** POST /admin-setting: every value in minutes. */
export async function saveAdminSettings(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("settingsEdit");
  if (isRefused(session)) return session;
  const values = record(input);
  const raw = Object.fromEntries(
    settingIds.flatMap((setting) => [
      [setting, text(values[setting], 20)],
      [`${setting}Unit`, text(values[`${setting}Unit`], 20)],
    ]),
  );
  const checked = settingsSchema.safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));

  const body: Record<string, number> = {};
  for (const setting of settingIds) {
    const minutes = minutesOf(checked.data[setting], checked.data[`${setting}Unit`]);
    if (minutes === null) return fail({ kind: "network" });
    body[settingLimits[setting].field] = minutes;
  }

  const result = await actionApi("/admin-setting", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(renameFields(result.error, formNames));
  refresh();
  return ok(null, t("settings.saved"));
}
