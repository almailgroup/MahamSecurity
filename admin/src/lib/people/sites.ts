import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { meetsPasswordRules } from "@/lib/password-rules";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

/*
 * Sites (site management accounts, inventory §5). The backend (routes/site/siteRoutes.ts,
 * controllers/site/siteController.ts, utils/validations/site/siteValidator.ts):
 * - POST /site/add-site { name, email, mobile, password, address, city, state, country, countryId,
 *   stateId, cityId, latitude, longitude, allowedRadius };
 * - PUT /site/update-site { siteId, …the same without password };
 * - `allowedRadius` is in KILOMETRES, 0.001–100. People think in metres, so the form asks for
 *   metres (1–100 000) and sends metres ÷ 1000.
 */

const message = (key: MessageKey) => ({ error: key });
const key = (name: string) => `companyPeople.sites.errors.${name}` as MessageKey;

export const SITE_NAME_PATTERN = /^[\p{L}\p{M}0-9\s_-]+$/u;
export const SITE_NAME_MIN = 2;
export const SITE_NAME_MAX = 50;
export const SITE_EMAIL_MAX = 100;
export const SITE_ADDRESS_MIN = 2;
export const SITE_ADDRESS_MAX = 255;
export const RADIUS_MIN_KM = 0.001;
export const RADIUS_MAX_KM = 100;
export const RADIUS_MIN_M = 1;
export const RADIUS_MAX_M = 100_000;
export const DEFAULT_RADIUS_M = 100;
/** Where a new site's map starts: Kuwait City (the old portal started in India). */
export const KUWAIT_CENTER: [number, number] = [29.3759, 47.9774];

/** Kilometres as the server stores them → whole metres for the form (0.3 → 300). */
export function kmToMetres(km: number | null | undefined): number | null {
  if (km === null || km === undefined || !Number.isFinite(km) || km <= 0) return null;
  return Math.round(km * 1000 * 10) / 10;
}

/** Metres from the form → kilometres for the server (300 → 0.3), without float noise. */
export function metresToKm(metres: number): number {
  return Number((metres / 1000).toFixed(6));
}

/** "300 m" or "1.5 km", for reading. */
export function radiusParts(km: number | null): { value: number; unit: "m" | "km" } | null {
  const metres = kmToMetres(km);
  if (metres === null) return null;
  return metres >= 1000 ? { value: Math.round((metres / 1000) * 100) / 100, unit: "km" } : { value: metres, unit: "m" };
}

const coordinate = (min: number, max: number, name: string) =>
  z
    .string()
    .trim()
    .min(1, message(key("locationRequired")))
    .refine((value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max), message(key(name)));

export function siteFormSchema(mode: "add" | "edit") {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, message(key("nameRequired")))
        .min(SITE_NAME_MIN, message(key("nameLength")))
        .max(SITE_NAME_MAX, message(key("nameLength")))
        .regex(SITE_NAME_PATTERN, message(key("nameCharacters"))),
      email: z
        .string()
        .trim()
        .min(1, message(key("emailRequired")))
        .max(SITE_EMAIL_MAX, message(key("emailLength")))
        .pipe(z.email(message(key("emailInvalid")))),
      dial: z.string().regex(/^\d{1,4}$/, message(key("countryCode"))),
      mobile: z
        .string()
        .transform(digitsOnly)
        .pipe(z.string().min(1, message(key("mobileRequired"))).regex(MOBILE_DIGITS, message(key("mobileInvalid")))),
      password:
        mode === "add"
          ? z
              .string()
              .min(1, message(key("passwordRequired")))
              .refine((value) => value === "" || meetsPasswordRules(value), message(key("passwordRules")))
          : z.string().optional(),
      address: z
        .string()
        .trim()
        .min(1, message(key("addressRequired")))
        .min(SITE_ADDRESS_MIN, message(key("addressLength")))
        .max(SITE_ADDRESS_MAX, message(key("addressLength"))),
      countryId: z.string().regex(/^[a-f0-9]{24}$/i, message(key("countryRequired"))),
      stateId: z.string().optional(),
      cityId: z.string().optional(),
      latitude: coordinate(-90, 90, "latitudeRange"),
      longitude: coordinate(-180, 180, "longitudeRange"),
      radius: z
        .string()
        .trim()
        .min(1, message(key("radiusRequired")))
        .refine((value) => /^\d+(\.\d)?$/.test(value), message(key("radiusFormat")))
        .refine((value) => Number(value) >= RADIUS_MIN_M && Number(value) <= RADIUS_MAX_M, message(key("radiusRange"))),
    })
    .superRefine((values, ctx) => {
      if (MOBILE_DIGITS.test(values.mobile)) {
        const stored = formatMobile(values.dial, values.mobile);
        if (stored.length < 8 || stored.length > 20) ctx.addIssue({ code: "custom", path: ["mobile"], message: key("mobileLength") });
      }
    });
}

export type SiteFormValues = z.infer<ReturnType<typeof siteFormSchema>>;

/** The body of POST /site/add-site or PUT /site/update-site. */
export function siteBody(
  mode: "add" | "edit",
  values: SiteFormValues,
  places: { country: string; state: string; city: string },
  siteId?: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: values.name,
    email: values.email,
    mobile: formatMobile(values.dial, values.mobile),
    address: values.address,
    country: places.country,
    state: places.state,
    city: places.city,
    countryId: values.countryId,
    stateId: values.stateId || null,
    cityId: values.cityId || null,
    latitude: Number(values.latitude),
    longitude: Number(values.longitude),
    allowedRadius: metresToKm(Number(values.radius)),
  };
  if (mode === "add") body.password = values.password;
  if (mode === "edit") body.siteId = siteId;
  return body;
}

/** Server field names → the form's names (422). */
export const SITE_FIELD_NAMES: Record<string, string> = { allowedRadius: "radius" };

/** The site form's starting values from GET /site/get-site (ids for the selects). */
export function siteEditIds(raw: unknown): { countryId: string; stateId: string; cityId: string } {
  const row = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const id = (value: unknown) =>
    typeof value === "string" ? value : typeof value === "object" && value !== null ? String((value as { _id?: unknown })._id ?? "") : "";
  return { countryId: id(row.countryId), stateId: id(row.stateId), cityId: id(row.cityId) };
}

/** `qrGeneratedAt` and whether a QR key exists, from GET /site/get-site (the key itself stays on the server). */
export function qrStateOf(raw: unknown): { has: boolean; generatedAt: string } {
  const row = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    has: typeof row.qrKey === "string" && row.qrKey.length > 0,
    generatedAt: typeof row.qrGeneratedAt === "string" ? row.qrGeneratedAt : "",
  };
}
