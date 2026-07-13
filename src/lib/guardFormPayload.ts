export type GuardPresentAddress = {
    fullAddress?: string;
    country?: string;
    state?: string;
    city?: string;
    street?: string;
    zipCode?: string;
};

/** Form-only keys that must not be sent as top-level API fields */
export const PRESENT_ADDRESS_FORM_FIELD_KEYS = [
    "presentAddressFull",
    "presentAddressCountryId",
    "presentAddressStateId",
    "presentAddressCityId",
    "presentAddressCountry",
    "presentAddressState",
    "presentAddressCity",
    "presentAddressStreet",
    "presentAddressZipCode",
] as const;

export const omitPresentAddressFormFields = <T extends Record<string, unknown>>(values: T) => {
    const next = { ...values };
    for (const key of PRESENT_ADDRESS_FORM_FIELD_KEYS) {
        delete next[key];
    }
    return next;
};

/** Passport fields are optional on Add Employee; never send empty values to the API. */
export const PASSPORT_FORM_FIELD_KEYS = ["passportNumber", "passportExpiryDate"] as const;

export const omitPassportFormFields = <T extends Record<string, unknown>>(values: T) => {
    const next = { ...values };
    for (const key of PASSPORT_FORM_FIELD_KEYS) {
        delete next[key];
    }
    return next;
};

export const stripEmptyPassportApiFields = <T extends { passportNumber?: string | null; passportExpiryDate?: string | Date | null }>(
    payload: T
): T => {
    const next = { ...payload };
    if (!next.passportNumber?.trim()) {
        delete next.passportNumber;
    }
    if (next.passportExpiryDate == null || next.passportExpiryDate === "") {
        delete next.passportExpiryDate;
    }
    return next;
};

export const presentAddressLine = (addr?: GuardPresentAddress | null): string => addr?.fullAddress?.trim() || "";

export const buildPresentAddress = (
    fullLine: string,
    country?: string,
    state?: string,
    city?: string,
    street?: string,
    zipCode?: string
): GuardPresentAddress | undefined => {
    const trimmed = fullLine?.trim();
    const hasCountry = country?.trim();
    const hasState = state?.trim();
    const hasCity = city?.trim();
    const hasStreet = street?.trim();
    const hasZipCode = zipCode?.trim();

    if (!trimmed && !hasCountry && !hasState && !hasCity && !hasStreet && !hasZipCode) return undefined;

    const presentAddress: GuardPresentAddress = {};
    if (trimmed) presentAddress.fullAddress = trimmed;
    if (hasCountry) presentAddress.country = country?.trim();
    if (hasState) presentAddress.state = state?.trim();
    if (hasCity) presentAddress.city = city?.trim();
    if (hasStreet) presentAddress.street = street?.trim();
    if (hasZipCode) presentAddress.zipCode = zipCode?.trim();

    return presentAddress;
};

export const formatOptionalGuardDate = (date: Date | string | null | undefined): string | undefined => {
    if (!date) return undefined;
    const parsed = date instanceof Date ? date : new Date(date);
    if (isNaN(parsed.getTime())) return undefined;
    return parsed.toISOString();
};

export const parseGuardDate = (value: Date | string | null | undefined): Date | null => {
    if (!value) return null;
    if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
};

export type GuardExtendedFormValues = {
    nationality?: string;
    civilId?: string;
    civilIdExpiryDate?: string | Date | null;
    passportNumber?: string;
    passportExpiryDate?: string | Date | null;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: string | Date | null;
    presentAddressFull?: string;
    presentAddressCountry?: string;
    presentAddressState?: string;
    presentAddressCity?: string;
    presentAddressStreet?: string;
    presentAddressZipCode?: string;
    qualification?: string;
    experience?: number | string;
    selfieReminderInterval?: number | string;
};

export const buildGuardPresentAddressPayload = (
    values: Pick<
        GuardExtendedFormValues,
        | "presentAddressFull"
        | "presentAddressCountry"
        | "presentAddressState"
        | "presentAddressCity"
        | "presentAddressStreet"
        | "presentAddressZipCode"
    >
): GuardPresentAddress | null =>
    buildPresentAddress(
        values.presentAddressFull || "",
        values.presentAddressCountry,
        values.presentAddressState,
        values.presentAddressCity,
        values.presentAddressStreet,
        values.presentAddressZipCode
    ) ?? null;

export const resolveSelfieReminderInterval = (
    value: number | string | undefined | null,
    defaultInterval: number
): number => {
    if (value === "" || value === undefined || value === null) {
        return defaultInterval;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        return defaultInterval;
    }
    if (parsed < 30) {
        return 30;
    }
    if (parsed > 720) {
        return 720;
    }
    return parsed;
};

export type AttendanceSettingRecord = {
    selfieReminderInterval?: number;
};

export const resolveAttendanceSettingRecord = (data: unknown): AttendanceSettingRecord | null => {
    if (Array.isArray(data)) {
        return (data[0] as AttendanceSettingRecord | undefined) ?? null;
    }
    if (data && typeof data === "object") {
        return data as AttendanceSettingRecord;
    }
    return null;
};

export const GUARD_ATTENDANCE_SETTING_QUERY_OPTIONS = {
    refetchOnMount: "always" as const,
    refetchOnWindowFocus: true,
    staleTime: 0,
    cacheTime: 0,
};

export const resolveDefaultSelfieReminderInterval = (
    attendanceSetting: AttendanceSettingRecord | null | undefined
): number => {
    const parsed = Number(attendanceSetting?.selfieReminderInterval);
    return Number.isFinite(parsed) && parsed >= 30 ? parsed : 30;
};

export const buildGuardExtendedApiFields = (
    values: GuardExtendedFormValues,
    defaultSelfieReminderInterval = 30,
    options?: { includePassport?: boolean }
) => {
    const includePassport = options?.includePassport ?? true;
    const trimmedPassportNumber = values.passportNumber?.trim();
    const passportExpiryDate = formatOptionalGuardDate(values.passportExpiryDate ?? null);

    return {
        nationality: values.nationality?.trim(),
        civilId: values.civilId?.trim() || undefined,
        civilIdExpiryDate: formatOptionalGuardDate(values.civilIdExpiryDate ?? null),
        ...(includePassport && trimmedPassportNumber
            ? { passportNumber: trimmedPassportNumber }
            : {}),
        ...(includePassport && passportExpiryDate
            ? { passportExpiryDate }
            : {}),
        drivingLicence: values.drivingLicence?.trim() || undefined,
        drivingLicenceExpiryDate: formatOptionalGuardDate(values.drivingLicenceExpiryDate ?? null),
        presentAddress: buildGuardPresentAddressPayload(values),
        qualification:
            values.qualification === undefined || values.qualification === null
                ? undefined
                : String(values.qualification).trim() || undefined,
        experience:
            values.experience === "" || values.experience === undefined || values.experience === null
                ? undefined
                : Number(values.experience),
        selfieReminderInterval: resolveSelfieReminderInterval(
            values.selfieReminderInterval,
            defaultSelfieReminderInterval
        ),
    };
};

export const emptyGuardExtendedFormValues = {
    nationality: "",
    civilId: "",
    civilIdExpiryDate: null as Date | null,
    passportNumber: "",
    passportExpiryDate: null as Date | null,
    drivingLicence: "",
    drivingLicenceExpiryDate: null as Date | null,
    presentAddressFull: "",
    qualification: "",
    experience: "" as number | string,
    selfieReminderInterval: "" as number | string,
};
