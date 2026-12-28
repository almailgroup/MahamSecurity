/**
 * The company profile (GET /company/get-company-settings, POST /company/create-company-settings),
 * with the server's limits (companySettingsValidator). Pure.
 */
import { z } from "zod";

import { obj, str } from "@/lib/time/read";

export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const ZIP_CODE = /^[0-9A-Za-z\s-]+$/;
/** The old portal takes SVG logos only (a raster logo would be cropped by the thumbnail step). */
export const LOGO_TYPES = ["image/svg+xml"] as const;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
/** Upload keys the logo may have: folder "logo", like the old form. */
export const LOGO_KEY = /^logo\/[\w.-]{1,200}$/;

export type CompanyProfile = {
  companyName: string;
  address: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zipcode: string;
  countryId: string;
  stateId: string;
  cityId: string;
  clientNumberPrefix: string;
  logo: string;
  zone: string;
};

/** `{}` when the company has saved nothing yet. */
export function toCompanyProfile(data: unknown): CompanyProfile {
  const row = obj(data);
  const place = obj(row.address);
  const id = (value: unknown) => {
    const text = str(value);
    return OBJECT_ID.test(text) ? text : "";
  };
  return {
    companyName: str(row.companyName),
    address: typeof row.address === "string" ? row.address : str(place.fullAddress),
    street: str(place.street),
    city: str(place.city),
    state: str(place.state),
    country: str(place.country),
    zipcode: str(place.zipCode),
    countryId: id(row.countryId),
    stateId: id(row.stateId),
    cityId: id(row.cityId),
    clientNumberPrefix: str(row.clientNumberPrefix),
    logo: str(row.logo),
    zone: str(row.attendanceTimezone),
  };
}

const trimmed = (min: number, max: number, minKey: "setup.profile.errors.nameLength" | "setup.profile.errors.addressLength") =>
  z.string().trim().min(min, minKey).max(max, minKey);

export const companyProfileSchema = z.object({
  companyName: trimmed(2, 100, "setup.profile.errors.nameLength"),
  address: trimmed(2, 255, "setup.profile.errors.addressLength"),
  countryId: z.string().regex(OBJECT_ID, "setup.profile.errors.country"),
  stateId: z.string().optional(),
  cityId: z.string().optional(),
  zipcode: z
    .string()
    .trim()
    .min(4, "setup.profile.errors.zipLength")
    .max(10, "setup.profile.errors.zipLength")
    .regex(ZIP_CODE, "setup.profile.errors.zipCharacters"),
  zone: z.string().trim().min(1, "setup.profile.errors.zone"),
});

export type CompanyProfileValues = z.infer<typeof companyProfileSchema>;

/**
 * The body of POST /company/create-company-settings. The server replaces the whole address, so the
 * street and the client number prefix it already has are sent back unchanged.
 */
export function companyProfileBody(
  values: CompanyProfileValues,
  names: { country: string; state: string; city: string },
  stored: CompanyProfile,
  logo: string,
) {
  return {
    companyName: values.companyName.trim(),
    address: values.address.trim(),
    city: names.city,
    state: names.state,
    country: names.country,
    ...(stored.street ? { street: stored.street } : {}),
    zipcode: values.zipcode.trim(),
    countryId: values.countryId,
    stateId: values.stateId && OBJECT_ID.test(values.stateId) ? values.stateId : "",
    cityId: values.cityId && OBJECT_ID.test(values.cityId) ? values.cityId : "",
    ...(stored.clientNumberPrefix ? { clientNumberPrefix: stored.clientNumberPrefix } : {}),
    logo,
    attendanceTimezone: values.zone.trim(),
  };
}

/** Every IANA time zone this server knows (the backend checks them with moment-timezone). */
export function timeZoneList(): string[] {
  try {
    const zones = Intl.supportedValuesOf("timeZone");
    return zones.includes("UTC") ? zones : [...zones, "UTC"];
  } catch {
    return ["Asia/Kuwait", "UTC"];
  }
}
