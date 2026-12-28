import { ymdInZone } from "@/lib/companies/dates";
import { splitMobile } from "@/lib/phone";

import type { PersonKind } from "./person-form";

/*
 * GET /gaurd/get-guard and GET /site-supervisor/get turned into the edit form's starting values,
 * and the site supervisor list rows (GET /site-supervisor/list). Ids are kept so the selects can
 * show the stored choice; odd or missing values become "" so the form never crashes.
 */

type Row = Record<string, unknown>;
const isRecord = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string =>
  typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
const idOf = (value: unknown): string => (typeof value === "string" ? value : isRecord(value) ? str(value._id) : "");
const day = (value: unknown, zone: string) => (typeof value === "string" && value ? ymdInZone(value, zone) : "");

export type StoredDocument = { id: string; name: string; url: string };

export type PersonEditValues = {
  id: string;
  name: string;
  email: string;
  dial: string;
  digits: string;
  photo: string;
  gender: "male" | "female" | "other" | "";
  dateOfBirth: string;
  height: string;
  weight: string;
  nationalityId: string;
  number: string;
  guardTypeId: string;
  siteId: string;
  siteIds: string[];
  /** Sites the person is on, with names (a site that is off may be missing from the choices). */
  sites: { id: string; name: string }[];
  leavePolicyId: string;
  leavePolicyName: string;
  joinDate: string;
  weekOffDays: number[];
  qualification: string;
  experience: string;
  assetReturn: "" | "yes" | "no";
  notes: string;
  address: string;
  countryId: string;
  stateId: string;
  cityId: string;
  presentSame: boolean;
  presentAddress: string;
  presentCountryId: string;
  presentStateId: string;
  presentCityId: string;
  presentStreet: string;
  presentZip: string;
  civilId: string;
  civilIdExpiry: string;
  passportNumber: string;
  passportExpiry: string;
  licence: string;
  licenceExpiry: string;
  documents: StoredDocument[];
  active: boolean;
};

const docsOf = (value: unknown): StoredDocument[] =>
  (Array.isArray(value) ? value : [])
    .filter(isRecord)
    .map((file) => ({
      id: str(file._id),
      name: str(file.name) || str(file.fileName),
      url: str(file.fileUrl) || str(file.path) || str(file.url),
    }))
    .filter((file) => file.url);

export function toPersonEditValues(kind: PersonKind, raw: unknown, zone: string): PersonEditValues | null {
  if (!isRecord(raw) || !str(raw._id)) return null;
  const inner = isRecord(kind === "employee" ? raw.guard : raw.supervisor) ? ((kind === "employee" ? raw.guard : raw.supervisor) as Row) : {};
  const address = isRecord(raw.address) ? raw.address : {};
  const present = isRecord(inner.presentAddress) ? inner.presentAddress : {};
  const phone = splitMobile(str(raw.mobile));
  const gender = str(inner.gender).toLowerCase();
  const nationality = inner.nationality ?? raw.nationality;
  const sites =
    kind === "employee"
      ? isRecord(raw.siteDetails)
        ? [{ id: str(raw.siteDetails._id), name: str(raw.siteDetails.name) }]
        : []
      : (Array.isArray(raw.sites) ? raw.sites : []).filter(isRecord).map((site) => ({ id: str(site._id), name: str(site.name) }));
  const supervisorSiteIds = Array.isArray(inner.siteManagementIds) ? inner.siteManagementIds.map(idOf).filter(Boolean) : [];
  const policy = isRecord(raw.leavePolicyDetails) ? raw.leavePolicyDetails : isRecord(raw.leavePolicy) ? raw.leavePolicy : {};
  const asset = inner.assetReturnEnabled;
  const experience = inner.experience;
  return {
    id: str(raw._id),
    name: str(raw.name),
    email: str(raw.email),
    dial: phone.dial,
    digits: phone.digits,
    photo: str(raw.profileImage),
    gender: gender === "male" || gender === "female" || gender === "other" ? gender : "",
    dateOfBirth: day(inner.dateOfBirth, zone),
    height: str(inner.height),
    weight: str(inner.weight),
    nationalityId: idOf(nationality),
    number: str(kind === "employee" ? inner.guardNumber : inner.supervisorNumber),
    guardTypeId: idOf(raw.guardType),
    siteId: kind === "employee" ? idOf(inner.siteManagementId) || (sites[0]?.id ?? "") : "",
    siteIds: kind === "supervisor" ? (supervisorSiteIds.length > 0 ? supervisorSiteIds : sites.map((site) => site.id)) : [],
    sites: sites.filter((site) => site.id),
    leavePolicyId: idOf(inner.leavePolicyId) || str(policy._id),
    leavePolicyName: str(policy.policyName),
    joinDate: day(inner.joinDate, zone),
    weekOffDays: Array.isArray(inner.weekOffDays)
      ? inner.weekOffDays.map(Number).filter((entry) => Number.isInteger(entry) && entry >= 0 && entry <= 6)
      : [],
    qualification: str(inner.qualification),
    experience: experience === null || experience === undefined ? "" : str(experience),
    assetReturn: asset === true ? "yes" : asset === false ? "no" : "",
    notes: str(inner.notes),
    address: str(address.fullAddress),
    countryId: idOf(raw.countryId),
    stateId: idOf(raw.stateId),
    cityId: idOf(raw.cityId),
    presentSame: inner.isPresentSameAsPermanent === true,
    presentAddress: str(present.fullAddress),
    presentCountryId: idOf(raw.presentAddressCountryId),
    presentStateId: idOf(raw.presentAddressStateId),
    presentCityId: idOf(raw.presentAddressCityId),
    presentStreet: str(present.street),
    presentZip: str(present.zipCode),
    civilId: str(inner.civilId),
    civilIdExpiry: day(inner.civilIdExpiryDate, zone),
    passportNumber: str(inner.passportNumber),
    passportExpiry: day(inner.passportExpiryDate, zone),
    licence: str(inner.drivingLicence),
    licenceExpiry: day(inner.drivingLicenceExpiryDate, zone),
    documents: docsOf(kind === "employee" ? raw.guardDocuments : (raw.documents ?? raw.siteSupervisorDocuments)),
    active: Number(raw.isActive) === 1,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Site supervisors                                                                               */
/* ---------------------------------------------------------------------------------------------- */

export type SupervisorRow = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  number: string;
  sites: string[];
  active: boolean;
  photo: string;
};

/** GET /site-supervisor/list rows: `{ name, email, mobile, supervisorNumber, sites: [{ _id, name }], isActive }`. */
export function toSupervisorRows(data: unknown): SupervisorRow[] {
  return (Array.isArray(data) ? data : []).filter(isRecord).flatMap((row) => {
    const id = str(row._id);
    if (!id) return [];
    const inner = isRecord(row.supervisor) ? row.supervisor : {};
    return [
      {
        id,
        name: str(row.name),
        email: str(row.email),
        mobile: str(row.mobile),
        number: str(row.supervisorNumber) || str(inner.supervisorNumber),
        sites: (Array.isArray(row.sites) ? row.sites : []).filter(isRecord).map((site) => str(site.name)).filter(Boolean),
        active: Number(row.isActive) === 1,
        photo: str(row.profileImage),
      },
    ];
  });
}

export type SupervisorDetails = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  photo: string;
  active: boolean;
  number: string;
  gender: "male" | "female" | "other" | "";
  dateOfBirth: string;
  nationality: string;
  qualification: string;
  experience: number | null;
  height: string;
  weight: string;
  joinDate: string;
  weekOffDays: number[];
  leavePolicy: string;
  sites: { id: string; name: string; active: boolean }[];
  civilId: string;
  civilIdExpiry: string;
  passport: string;
  passportExpiry: string;
  licence: string;
  licenceExpiry: string;
  permanentAddress: string;
  permanentPlace: { country: string; state: string; city: string };
  presentAddress: string;
  presentPlace: { country: string; state: string; city: string };
  notes: string;
  files: { url: string; name: string }[];
};

const placeOf = (value: unknown) => {
  const record = isRecord(value) ? value : {};
  return { country: str(record.country), state: str(record.state), city: str(record.city) };
};

/** GET /site-supervisor/get?siteSupervisorId= for the details page. */
export function toSupervisorDetails(raw: unknown): SupervisorDetails | null {
  if (!isRecord(raw) || !str(raw._id)) return null;
  const inner = isRecord(raw.supervisor) ? raw.supervisor : {};
  const address = isRecord(raw.address) ? raw.address : {};
  const present = isRecord(inner.presentAddress) ? inner.presentAddress : {};
  const policy = isRecord(raw.leavePolicy) ? raw.leavePolicy : {};
  const gender = str(inner.gender).toLowerCase();
  const experience = inner.experience === null || inner.experience === undefined ? null : Number(inner.experience);
  return {
    id: str(raw._id),
    name: str(raw.name),
    email: str(raw.email),
    mobile: str(raw.mobile),
    photo: str(raw.profileImage),
    active: Number(raw.isActive) === 1,
    number: str(inner.supervisorNumber),
    gender: gender === "male" || gender === "female" || gender === "other" ? gender : "",
    dateOfBirth: str(inner.dateOfBirth),
    nationality: str(raw.nationalityDisplay) || str(inner.nationalityDisplay),
    qualification: str(inner.qualification),
    experience: experience !== null && Number.isFinite(experience) ? experience : null,
    height: str(inner.height),
    weight: str(inner.weight),
    joinDate: str(inner.joinDate),
    weekOffDays: Array.isArray(inner.weekOffDays)
      ? inner.weekOffDays.map(Number).filter((entry) => Number.isInteger(entry) && entry >= 0 && entry <= 6)
      : [],
    leavePolicy: str(policy.policyName),
    sites: (Array.isArray(raw.sites) ? raw.sites : [])
      .filter(isRecord)
      .map((site) => ({ id: str(site._id), name: str(site.name), active: Number(site.isActive ?? 1) === 1 }))
      .filter((site) => site.id),
    civilId: str(inner.civilId),
    civilIdExpiry: str(inner.civilIdExpiryDate),
    passport: str(inner.passportNumber),
    passportExpiry: str(inner.passportExpiryDate),
    licence: str(inner.drivingLicence),
    licenceExpiry: str(inner.drivingLicenceExpiryDate),
    permanentAddress: str(address.fullAddress),
    permanentPlace: placeOf(raw.permanentAddressLocation ?? address),
    presentAddress: str(present.fullAddress),
    presentPlace: placeOf(raw.presentAddressLocation ?? present),
    notes: str(inner.notes),
    files: docsOf(raw.documents).map((file) => ({ url: file.url, name: file.name })),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Choices for the form's selects                                                                 */
/* ---------------------------------------------------------------------------------------------- */

export type Choice = { value: string; label: string };

/** GET /countries/list-countries?isAll=3 → countries (by name) and nationalities (by nationality). */
export function toCountryChoices(data: unknown): { countries: Choice[]; nationalities: Choice[] } {
  const rows = (Array.isArray(data) ? data : []).filter(isRecord).filter((row) => str(row._id));
  const countries = rows
    .map((row) => ({ value: str(row._id), label: str(row.name) }))
    .filter((row) => row.label)
    .sort((a, b) => a.label.localeCompare(b.label));
  const nationalities = rows
    .map((row) => ({ value: str(row._id), label: str(row.nationality) || str(row.name) }))
    .filter((row) => row.label)
    .sort((a, b) => a.label.localeCompare(b.label));
  return { countries, nationalities };
}

/** GET /countries/list-states and /list-cities: `[{ _id, name }]`. */
export function toNamedChoices(data: unknown): Choice[] {
  return (Array.isArray(data) ? data : [])
    .filter(isRecord)
    .map((row) => ({ value: str(row._id), label: str(row.name) }))
    .filter((row) => row.value && row.label);
}

/** Active employee types (GET /gaurd/get-guard-types) for the form: `isActive == 1` only, like the old form. */
export function toActiveTypeChoices(data: unknown): Choice[] {
  return (Array.isArray(data) ? data : [])
    .filter(isRecord)
    .filter((row) => Number(row.isActive) === 1)
    .map((row) => ({ value: str(row._id), label: str(row.title) }))
    .filter((row) => row.value && row.label);
}

/** Sites (GET /site/site-list) for the form: every site except those switched off (`isActive !== 0` in the old form keeps all). */
export function toSiteChoices(data: unknown): (Choice & { active: boolean })[] {
  return (Array.isArray(data) ? data : [])
    .filter(isRecord)
    .map((row) => ({ value: str(row._id), label: str(row.name), active: Number(row.isActive) === 1 }))
    .filter((row) => row.value && row.label);
}

/** Leave policies (GET /company-leave-policy/company-get-leave-policies): `[{ _id, policyName }]`. */
export function toPolicyChoices(data: unknown): Choice[] {
  return (Array.isArray(data) ? data : [])
    .filter(isRecord)
    .map((row) => ({ value: str(row._id), label: str(row.policyName) }))
    .filter((row) => row.value && row.label);
}
