/**
 * Selfie reminder settings (GET and PUT /setting/selfie-reminder): the company's default and the
 * sites that have their own. The ranges are the server's (selfieReminderSettingValidator): when
 * reminders are on, at least 1 reminder, 3 minutes to answer and 1 minute for the other two. Pure.
 */
import { z } from "zod";

import type { Option } from "@/lib/time/model";
import { arr, idOf, num, obj, str } from "@/lib/time/read";

import { inRange, numberOf, wholeNumber, type Range } from "./numbers";

export const SELFIE_NUMBERS = ["count", "timeout", "warning", "cooldown"] as const;
export type SelfieNumber = (typeof SELFIE_NUMBERS)[number];

/** The server's field of each number. */
export const SELFIE_FIELD: Record<SelfieNumber, string> = {
  count: "selfieReminderCount",
  timeout: "selfieActionTimeoutMinutes",
  warning: "selfieWarningUploadMinutes",
  cooldown: "selfieReminderResendCooldownMinutes",
};

/** Ranges when reminders are on (the server's minimums then), and the widest range it stores. */
export const SELFIE_LIMITS: Record<SelfieNumber, Range & { storedMin: number; fallback: number }> = {
  count: { min: 1, max: 20, rangeKey: "setup.ranges.count1to20", storedMin: 0, fallback: 0 },
  timeout: { min: 3, max: 120, rangeKey: "setup.ranges.m3to120", storedMin: 0, fallback: 15 },
  warning: { min: 1, max: 120, rangeKey: "setup.ranges.m1to120", storedMin: 0, fallback: 15 },
  cooldown: { min: 1, max: 1440, rangeKey: "setup.ranges.m1to1440", storedMin: 0, fallback: 30 },
};

export type SelfieValues = Record<SelfieNumber, number | null>;
export type SelfieDefaults = { enabled: boolean; values: Record<SelfieNumber, number> };
/** `enabled` null and an empty number mean "the same as the company". */
export type SelfieOverride = { siteId: string; siteName: string; enabled: boolean | null; values: SelfieValues };
export type SelfieSettings = { defaults: SelfieDefaults; overrides: SelfieOverride[]; sites: Option[] };

const stored = (value: unknown, number: SelfieNumber) => inRange(num(value), { min: SELFIE_LIMITS[number].storedMin, max: SELFIE_LIMITS[number].max });

export function toSelfieSettings(data: unknown): SelfieSettings {
  const row = obj(data);
  const defaults = obj(row.companyDefaults);
  const values = {} as Record<SelfieNumber, number>;
  for (const number of SELFIE_NUMBERS) values[number] = stored(defaults[SELFIE_FIELD[number]], number) ?? SELFIE_LIMITS[number].fallback;
  const names = new Map(arr(row.sites).map((site) => [idOf(site), str(obj(site).name)]));
  const overrides = arr(row.siteOverrides)
    .map((entry) => {
      const site = obj(entry);
      const siteId = idOf(site.siteId);
      const own = {} as SelfieValues;
      for (const number of SELFIE_NUMBERS) own[number] = stored(site[SELFIE_FIELD[number]], number);
      return {
        siteId,
        siteName: str(site.siteName) || names.get(siteId) || "",
        enabled: typeof site.selfieReminderEnabled === "boolean" ? site.selfieReminderEnabled : null,
        values: own,
      };
    })
    .filter((entry) => entry.siteId)
    .sort((a, b) => a.siteName.localeCompare(b.siteName));
  return {
    defaults: { enabled: defaults.selfieReminderEnabled === true, values },
    overrides,
    sites: arr(row.sites)
      .map((site) => ({ value: idOf(site), label: str(obj(site).name) }))
      .filter((site) => site.value),
  };
}

const numbersShape = Object.fromEntries(SELFIE_NUMBERS.map((number) => [number, z.string().optional()])) as Record<SelfieNumber, z.ZodOptional<z.ZodString>>;

/** When reminders are on every number is needed, in its range; when off the numbers are kept as they are. */
export const selfieDefaultsSchema = z.object({ enabled: z.boolean(), ...numbersShape }).superRefine((values, ctx) => {
  if (!values.enabled) return;
  for (const number of SELFIE_NUMBERS) {
    const checked = wholeNumber(SELFIE_LIMITS[number]).safeParse(values[number] ?? "");
    if (!checked.success) ctx.addIssue({ code: "custom", path: [number], message: checked.error.issues[0]?.message ?? "setup.errors.required" });
  }
});

/** One site of its own: on (every number needed, like the company's) or off. */
export const selfieOverrideSchema = z
  .object({ siteId: z.string().regex(/^[a-f0-9]{24}$/i, "setup.selfie.errors.site"), enabled: z.boolean(), ...numbersShape })
  .superRefine((values, ctx) => {
    if (!values.enabled) return;
    for (const number of SELFIE_NUMBERS) {
      const checked = wholeNumber(SELFIE_LIMITS[number]).safeParse(values[number] ?? "");
      if (!checked.success) ctx.addIssue({ code: "custom", path: [number], message: checked.error.issues[0]?.message ?? "setup.errors.required" });
    }
  });

export type SelfieOverrideInput = { siteId: string; enabled: boolean; values: SelfieValues };

/** The numbers to keep when reminders are off: the stored ones, else the old portal's safe values (0, 15, 15, 30). */
function offValues(values: SelfieValues | Record<SelfieNumber, number>): Record<SelfieNumber, number> {
  const kept = {} as Record<SelfieNumber, number>;
  for (const number of SELFIE_NUMBERS) {
    const value = values[number];
    kept[number] = typeof value === "number" && (number === "count" ? value >= 0 : value > 0) ? value : SELFIE_LIMITS[number].fallback;
  }
  return kept;
}

/** The site's settings the form describes (numbers read from the boxes when on; kept when off). */
export function overrideFrom(values: z.infer<typeof selfieOverrideSchema>, current?: SelfieOverride): SelfieOverrideInput {
  const read = {} as SelfieValues;
  for (const number of SELFIE_NUMBERS) read[number] = values.enabled ? numberOf(values[number]) : (current?.values[number] ?? null);
  return { siteId: values.siteId, enabled: values.enabled, values: read };
}

const defaultsBody = (defaults: SelfieDefaults) =>
  Object.fromEntries([
    ["selfieReminderEnabled", defaults.enabled],
    ...SELFIE_NUMBERS.map((number) => [SELFIE_FIELD[number], defaults.values[number]]),
  ]);

/** A site that is off keeps safe numbers, as the old page sent; one the server stores as "same as the company" (null) is sent back as it is. */
function overrideBody(override: { siteId: string; enabled: boolean | null; values: SelfieValues }) {
  const values = override.enabled === false ? offValues(override.values) : override.values;
  return Object.fromEntries([
    ["siteId", override.siteId],
    ["selfieReminderEnabled", override.enabled],
    ...SELFIE_NUMBERS.map((number) => [SELFIE_FIELD[number], values[number]]),
  ]);
}

export type SelfieChange = { defaults?: SelfieDefaults; site?: SelfieOverrideInput; removeSite?: string; removeAll?: boolean };

/**
 * The body of PUT /setting/selfie-reminder. The server replaces the site list: sites left out lose
 * their own settings. So each save sends everything, with one change: new defaults, one site
 * added or changed, one site removed, or every site removed.
 */
export function selfieBody(current: SelfieSettings, change: SelfieChange): Record<string, unknown> {
  const defaults = change.defaults ?? current.defaults;
  let overrides: { siteId: string; enabled: boolean | null; values: SelfieValues }[] = change.removeAll ? [] : current.overrides.filter((entry) => entry.siteId !== change.removeSite);
  if (change.site) {
    const site = change.site;
    overrides = overrides.some((entry) => entry.siteId === site.siteId) ? overrides.map((entry) => (entry.siteId === site.siteId ? site : entry)) : [...overrides, site];
  }
  return { ...defaultsBody({ enabled: defaults.enabled, values: defaults.enabled ? defaults.values : offValues(defaults.values) }), siteOverrides: overrides.map(overrideBody) };
}

/** New defaults from the form: numbers typed when on; the stored ones when off. */
export function defaultsFrom(values: z.infer<typeof selfieDefaultsSchema>, current: SelfieDefaults): SelfieDefaults {
  const next = { ...current.values };
  if (values.enabled) for (const number of SELFIE_NUMBERS) next[number] = numberOf(values[number]) ?? current.values[number];
  return { enabled: values.enabled, values: next };
}

/** Whether reminders reach a site's employees: its own switch, else the company's. */
export const siteIsOn = (override: Pick<SelfieOverride, "enabled">, defaults: SelfieDefaults) => override.enabled ?? defaults.enabled;
