export type GuardPresentAddress = {
    fullAddress?: string;
    country?: string;
    state?: string;
    city?: string;
    street?: string;
    zipCode?: string;
};

export const presentAddressLine = (addr?: GuardPresentAddress | null): string => addr?.fullAddress?.trim() || "";

export const buildPresentAddress = (fullLine: string): GuardPresentAddress | undefined => {
    const trimmed = fullLine?.trim();
    if (!trimmed) return undefined;
    return { fullAddress: trimmed };
};

export const formatOptionalGuardDate = (date: Date | null | undefined): string | undefined => {
    if (!date || !(date instanceof Date) || isNaN(date.getTime())) return undefined;
    return date.toISOString();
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
    civilIdExpiryDate?: Date | null;
    passportNumber?: string;
    passportExpiryDate?: Date | null;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: Date | null;
    presentAddressFull?: string;
    qualification?: string;
    experience?: number | string;
};

export const buildGuardExtendedApiFields = (values: GuardExtendedFormValues) => ({
    nationality: values.nationality?.trim(),
    civilId: values.civilId?.trim() || undefined,
    civilIdExpiryDate: formatOptionalGuardDate(values.civilIdExpiryDate ?? null),
    passportNumber: values.passportNumber?.trim(),
    passportExpiryDate: formatOptionalGuardDate(values.passportExpiryDate ?? null),
    drivingLicence: values.drivingLicence?.trim() || undefined,
    drivingLicenceExpiryDate: formatOptionalGuardDate(values.drivingLicenceExpiryDate ?? null),
    presentAddress: buildPresentAddress(values.presentAddressFull || ""),
    qualification:
        values.qualification === undefined || values.qualification === null
            ? undefined
            : String(values.qualification).trim() || undefined,
    experience:
        values.experience === "" || values.experience === undefined || values.experience === null
            ? undefined
            : Number(values.experience),
});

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
};
