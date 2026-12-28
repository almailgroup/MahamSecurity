import { z } from "zod";

import type { MessageKey } from "@/i18n/types";
import { meetsPasswordRules } from "@/lib/password-rules";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

/*
 * The employee and site supervisor form (inventory §4.2, §4.3, §5.5). Limits copy the backend's
 * validators (backend/src/utils/validations/guard/guardTypeValidator.ts guardValidator and
 * guardupdateValidator; siteSupervisor/siteSupervisorValidator.ts), so the browser says what the
 * server would say. One client-only rule is kept from the old portal: the 18-year minimum age
 * (the server's rule is commented out, so it would accept a child's date of birth).
 */

export type PersonKind = "employee" | "supervisor";
export type PersonMode = "add" | "edit";

const message = (key: MessageKey) => ({ error: key });
const key = (name: string) => `companyPeople.form.errors.${name}` as MessageKey;

/** Letters of any language, spaces and hyphens, at least one letter, no leading hyphen (PERSON_NAME_PATTERN). */
export const PERSON_NAME_PATTERN = /^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;
export const NAME_MIN = 2;
export const NAME_MAX = 50;
export const EMAIL_MAX = 100;
export const MOBILE_MIN = 8;
export const MOBILE_MAX = 20;
export const NUMBER_MAX = 30;
export const NUMBER_PATTERN = /^[A-Za-z0-9-]+$/;
export const MEASURE_PATTERN = /^\d{1,3}(\.\d{1,2})?$/;
export const HEIGHT_MAX_CM = 300;
export const WEIGHT_MAX_KG = 500;
export const ADDRESS_MIN = 2;
export const ADDRESS_MAX = 255;
export const PLACE_MAX = 100;
export const STREET_MAX = 255;
export const ZIP_MAX = 20;
export const CIVIL_ID_PATTERN = /^\d{12}$/;
export const PASSPORT_PATTERN = /^[A-Za-z0-9]+$/;
export const PASSPORT_MIN = 5;
export const PASSPORT_MAX = 20;
export const LICENCE_PATTERN = /^[A-Za-z0-9-]+$/;
export const LICENCE_MIN = 5;
export const LICENCE_MAX = 30;
export const TEXT_MIN = 2;
export const QUALIFICATION_MAX = 100;
export const NOTES_MAX = 255;
export const EXPERIENCE_MAX = 60;
export const WEEK_OFF_MAX = 5;
export const MIN_AGE = 18;
/** Documents: at most 5 files, each and all together at most 5 MB (the old portal's limits). */
export const DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const DOCUMENTS_MAX = 5;
export const DOCUMENTS_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** `+965 50001234` from the two fields, or "" when no number was typed. */
export function storedPersonMobile(dial: string, digits: string): string {
  const clean = digitsOnly(digits);
  return clean ? formatMobile(dial, clean) : "";
}

/** A comma list from a hidden field ("1,3") → unique numbers 0–6, in order. */
export function parseWeekOff(value: string): number[] {
  const days = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^\d$/.test(part))
    .map(Number)
    .filter((day) => day >= 0 && day <= 6);
  return [...new Set(days)].sort((a, b) => a - b);
}

/** A comma list of ids from a hidden field. */
export function parseIds(value: string): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((part) => part.trim())
        .filter((part) => OBJECT_ID.test(part)),
    ),
  ];
}

/** The age in whole years on `today` (both `YYYY-MM-DD`). */
export function ageOn(birth: string, today: string): number {
  const [by, bm, bd] = birth.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

const isRealDay = (value: string) => {
  if (!YMD.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const optionalText = (max: number, minKey: string, maxKey: string, min = TEXT_MIN) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || value.length >= min, message(key(minKey)))
    .refine((value) => value.length <= max, message(key(maxKey)));

const optionalDay = z
  .string()
  .trim()
  .refine((value) => value === "" || isRealDay(value), message(key("dateInvalid")));

/**
 * The form's schema. `today` is the company's day (`YYYY-MM-DD`), for the date of birth. The
 * number is required when editing an employee (guardupdateValidator), optional otherwise.
 */
export function personFormSchema(kind: PersonKind, mode: PersonMode, today: string) {
  const numberField =
    kind === "employee" && mode === "edit"
      ? z
          .string()
          .trim()
          .min(1, message(key("numberRequired")))
          .max(NUMBER_MAX, message(key("numberLength")))
          .regex(NUMBER_PATTERN, message(key("numberCharacters")))
      : z
          .string()
          .trim()
          .max(NUMBER_MAX, message(key("numberLength")))
          .refine((value) => value === "" || NUMBER_PATTERN.test(value), message(key("numberCharacters")));

  const base = z.object({
    name: z
      .string()
      .trim()
      .min(1, message(key("nameRequired")))
      .min(NAME_MIN, message(key("nameLength")))
      .max(NAME_MAX, message(key("nameLength")))
      .regex(PERSON_NAME_PATTERN, message(key("nameLetters"))),
    email: z
      .string()
      .trim()
      .max(EMAIL_MAX, message(key("emailLength")))
      .refine((value) => value === "" || z.email().safeParse(value).success, message(key("emailInvalid"))),
    dial: z.string().regex(/^\d{1,4}$/, message(key("countryCode"))),
    mobile: z
      .string()
      .transform(digitsOnly)
      .refine((value) => value === "" || MOBILE_DIGITS.test(value), message(key("mobileInvalid"))),
    password:
      mode === "add"
        ? z
            .string()
            .min(1, message(key("passwordRequired")))
            .refine((value) => value === "" || meetsPasswordRules(value), message(key("passwordRules")))
        : z.string().optional(),
    gender: z.enum(["male", "female", "other"], message(key("genderRequired"))),
    dateOfBirth: z
      .string()
      .trim()
      .min(1, message(key("birthRequired")))
      .refine(isRealDay, message(key("dateInvalid")))
      .refine((value) => !isRealDay(value) || value < today, message(key("birthPast")))
      .refine((value) => !isRealDay(value) || value >= today || ageOn(value, today) >= MIN_AGE, message(key("birthAge"))),
    height: z
      .string()
      .trim()
      .refine((value) => value === "" || MEASURE_PATTERN.test(value), message(key("heightFormat")))
      .refine((value) => value === "" || Number(value) <= HEIGHT_MAX_CM, message(key("heightMax"))),
    weight: z
      .string()
      .trim()
      .refine((value) => value === "" || MEASURE_PATTERN.test(value), message(key("weightFormat")))
      .refine((value) => value === "" || Number(value) <= WEIGHT_MAX_KG, message(key("weightMax"))),
    nationality: z.string().regex(OBJECT_ID, message(key("nationalityRequired"))),
    number: numberField,
    guardType: kind === "employee" ? z.string().regex(OBJECT_ID, message(key("typeRequired"))) : z.string().optional(),
    siteId: z
      .string()
      .refine((value) => value === "" || OBJECT_ID.test(value), message(key("siteInvalid")))
      .optional(),
    siteIds:
      kind === "supervisor"
        ? z.string().refine((value) => parseIds(value).length > 0, message(key("sitesRequired")))
        : z.string().optional(),
    leavePolicyId: z.string().regex(OBJECT_ID, message(key("policyRequired"))),
    joinDate: z
      .string()
      .trim()
      .min(1, message(key("joinRequired")))
      .refine(isRealDay, message(key("dateInvalid"))),
    weekOffDays: z.string().refine((value) => parseWeekOff(value).length <= WEEK_OFF_MAX, message(key("weekOffMax"))),
    qualification: optionalText(QUALIFICATION_MAX, "qualificationLength", "qualificationLength"),
    experience: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,2}(\.\d{1,2})?$/.test(value), message(key("experienceFormat")))
      .refine((value) => value === "" || Number(value) <= EXPERIENCE_MAX, message(key("experienceFormat"))),
    assetReturn: z.enum(["", "yes", "no"]).optional(),
    notes: optionalText(NOTES_MAX, "notesLength", "notesLength"),
    address: z
      .string()
      .trim()
      .min(1, message(key("addressRequired")))
      .min(ADDRESS_MIN, message(key("addressLength")))
      .max(ADDRESS_MAX, message(key("addressLength"))),
    countryId: z.string().regex(OBJECT_ID, message(key("countryRequired"))),
    stateId: z.string().optional(),
    cityId: z.string().optional(),
    presentSame: z.boolean().optional(),
    presentAddress: z
      .string()
      .trim()
      .max(ADDRESS_MAX, message(key("addressLength")))
      .optional(),
    presentCountryId: z.string().optional(),
    presentStateId: z.string().optional(),
    presentCityId: z.string().optional(),
    presentStreet: z
      .string()
      .trim()
      .max(STREET_MAX, message(key("streetLength")))
      .optional(),
    presentZip: z
      .string()
      .trim()
      .max(ZIP_MAX, message(key("zipLength")))
      .optional(),
    civilId: z
      .string()
      .trim()
      .refine((value) => value === "" || CIVIL_ID_PATTERN.test(value), message(key("civilIdFormat"))),
    civilIdExpiry: optionalDay,
    passportNumber: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || (value.length >= PASSPORT_MIN && value.length <= PASSPORT_MAX && PASSPORT_PATTERN.test(value)),
        message(key("passportFormat")),
      ),
    passportExpiry: optionalDay,
    licence: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || (value.length >= LICENCE_MIN && value.length <= LICENCE_MAX && LICENCE_PATTERN.test(value)),
        message(key("licenceFormat")),
      ),
    licenceExpiry: optionalDay,
  });

  // Runs even when other fields are wrong, so every problem shows after one try (`when`).
  return base.superRefine(
    (values, ctx) => {
      if (!values.email && !values.mobile) {
        ctx.addIssue({
          code: "custom",
          path: ["email"],
          message: key("contactRequired"),
        });
      }
      if (values.mobile && MOBILE_DIGITS.test(values.mobile)) {
        const stored = formatMobile(values.dial ?? "", values.mobile);
        if (stored.length < MOBILE_MIN || stored.length > MOBILE_MAX) {
          ctx.addIssue({
            code: "custom",
            path: ["mobile"],
            message: key("mobileLength"),
          });
        }
      }
      if (!values.civilId && !values.passportNumber) {
        ctx.addIssue({
          code: "custom",
          path: ["civilId"],
          message: key("civilOrPassport"),
        });
      }
      if (values.civilId && !values.civilIdExpiry) {
        ctx.addIssue({
          code: "custom",
          path: ["civilIdExpiry"],
          message: key("expiryRequired"),
        });
      }
      if (values.passportNumber && !values.passportExpiry) {
        ctx.addIssue({
          code: "custom",
          path: ["passportExpiry"],
          message: key("expiryRequired"),
        });
      }
      if (!values.presentSame) {
        const present = values.presentAddress ?? "";
        if (present && present.length < ADDRESS_MIN) {
          ctx.addIssue({
            code: "custom",
            path: ["presentAddress"],
            message: key("addressLength"),
          });
        }
      }
    },
    { when: () => true },
  );
}

export type PersonFormValues = z.infer<ReturnType<typeof personFormSchema>>;

/** Names of the chosen places, sent with their ids (the server stores both). */
export type PlaceNames = {
  country: string;
  state: string;
  city: string;
  presentCountry: string;
  presentState: string;
  presentCity: string;
};

/** A stored document: `{ name, path, type, size, thumbnail }`, as the backend keeps it. */
export type UploadedDocument = {
  name: string;
  path: string;
  type: string;
  size: number;
  thumbnail: string | null;
};

const orNull = (value: string | undefined) => (value && value.trim() ? value.trim() : null);
const orUndefined = (value: string | undefined) => (value && value.trim() ? value.trim() : undefined);

/**
 * The body of POST /gaurd/add-guard, PUT /gaurd/update-guard, POST /site-supervisor/add and PUT
 * /site-supervisor/update, from checked values (the old portal's field names and empty values).
 */
export function personBody(
  kind: PersonKind,
  mode: PersonMode,
  values: PersonFormValues,
  places: PlaceNames,
  extra: {
    photo?: string | null;
    documents: UploadedDocument[];
    removeDocuments: string[];
  },
): Record<string, unknown> {
  const same = Boolean(values.presentSame);
  const presentAddress = same
    ? {
        fullAddress: values.address,
        country: places.country,
        state: places.state,
        city: places.city,
        street: values.presentStreet ?? "",
        zipCode: values.presentZip ?? "",
      }
    : {
        fullAddress: values.presentAddress ?? "",
        country: places.presentCountry,
        state: places.presentState,
        city: places.presentCity,
        street: values.presentStreet ?? "",
        zipCode: values.presentZip ?? "",
      };
  const body: Record<string, unknown> = {
    name: values.name,
    email: values.email,
    mobile: storedPersonMobile(values.dial, values.mobile),
    gender: values.gender,
    dateOfBirth: values.dateOfBirth,
    height: orUndefined(values.height),
    weight: orUndefined(values.weight),
    nationality: values.nationality,
    joinDate: values.joinDate,
    weekOffDays: parseWeekOff(values.weekOffDays),
    qualification: orNull(values.qualification),
    experience: values.experience ? Number(values.experience) : null,
    notes: orUndefined(values.notes),
    address: values.address,
    country: places.country,
    state: places.state,
    city: places.city,
    countryId: values.countryId,
    stateId: orNull(values.stateId),
    cityId: orNull(values.cityId),
    isPresentSameAsPermanent: same,
    presentAddress,
    presentAddressCountryId: same ? values.countryId : orNull(values.presentCountryId),
    presentAddressStateId: same ? orNull(values.stateId) : orNull(values.presentStateId),
    presentAddressCityId: same ? orNull(values.cityId) : orNull(values.presentCityId),
    civilId: orNull(values.civilId),
    civilIdExpiryDate: orNull(values.civilIdExpiry),
    drivingLicence: orNull(values.licence),
    drivingLicenceExpiryDate: orNull(values.licenceExpiry),
    leavePolicyId: values.leavePolicyId,
  };
  // The server refuses an empty passport number or day: they are left out (stripEmptyPassportApiFields).
  if (values.passportNumber) body.passportNumber = values.passportNumber;
  if (values.passportExpiry) body.passportExpiryDate = values.passportExpiry;
  if (extra.photo !== undefined) body.profileImage = extra.photo;
  if (mode === "add") body.password = values.password;
  if (mode === "edit" && extra.removeDocuments.length > 0) body.removeDocument = extra.removeDocuments;

  if (kind === "employee") {
    body.guardType = values.guardType;
    body.siteManagementId = orNull(values.siteId);
    if (values.number) body.guardNumber = values.number;
    if (values.assetReturn === "yes") body.assetReturnEnabled = true;
    if (values.assetReturn === "no") body.assetReturnEnabled = false;
    body.guardDocument = extra.documents;
  } else {
    body.siteManagementIds = parseIds(values.siteIds ?? "");
    if (values.number) body.supervisorNumber = values.number;
    body.siteSupervisorDocument = extra.documents;
  }
  return body;
}

/** Server field names → the form's own names, for 422 messages. */
export const PERSON_FIELD_NAMES: Record<string, string> = {
  guardNumber: "number",
  supervisorNumber: "number",
  siteManagementId: "siteId",
  siteManagementIds: "siteIds",
  civilIdExpiryDate: "civilIdExpiry",
  passportExpiryDate: "passportExpiry",
  drivingLicence: "licence",
  drivingLicenceExpiryDate: "licenceExpiry",
  presentAddressCountryId: "presentCountryId",
  presentAddressStateId: "presentStateId",
  presentAddressCityId: "presentCityId",
  isPresentSameAsPermanent: "presentSame",
  assetReturnEnabled: "assetReturn",
  profileImage: "photo",
  guardDocument: "documents",
  siteSupervisorDocument: "documents",
};
