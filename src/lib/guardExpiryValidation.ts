import type { ZodSchema } from "zod";
import { MAX_WEEK_OFF_DAYS } from "@/lib/weekOffDays";

export type GuardConditionalExpiryValues = {
    civilId?: string | null;
    civilIdExpiryDate?: Date | string | null;
    drivingLicence?: string | null;
    drivingLicenceExpiryDate?: Date | string | null;
    passportNumber?: string | null;
    passportExpiryDate?: Date | string | null;
};

export type GuardConditionalPairValues = {
    email?: string | null;
    mobile?: string | null;
    civilId?: string | null;
    passportNumber?: string | null;
};

const hasNonEmptyString = (value: unknown): boolean =>
    typeof value === "string" && value.trim().length > 0;

const hasMobileSubscriberDigits = (value: unknown): boolean => {
    if (value == null || value === "") return false;
    const subscriberDigits = String(value).trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "");
    return subscriberDigits.length > 0;
};

const hasContactEmailValue = (value: unknown): boolean => hasNonEmptyString(value);

const hasValidExpiryDate = (value: unknown): boolean => {
    if (value === undefined || value === null || value === "") return false;
    const parsed = value instanceof Date ? value : new Date(String(value));
    return !Number.isNaN(parsed.getTime());
};

export const getGuardConditionalPairErrors = (
    values: GuardConditionalPairValues,
    t: (key: string) => string,
    options?: { includePassportInPair?: boolean }
): Record<string, string> => {
    const errors: Record<string, string> = {};
    const includePassportInPair = options?.includePassportInPair ?? true;

    if (!hasContactEmailValue(values.email) && !hasMobileSubscriberDigits(values.mobile)) {
        const message = t("guard_module.email_or_mobile_required");
        errors.email = message;
        errors.mobile = message;
    }

    if (!hasNonEmptyString(values.civilId) && !hasNonEmptyString(values.passportNumber)) {
        const message = t("guard_module.civil_id_or_passport_required");
        errors.civilId = message;
        if (includePassportInPair) {
            errors.passportNumber = message;
        }
    }

    return errors;
};

export const getGuardConditionalExpiryErrors = (
    values: GuardConditionalExpiryValues,
    t: (key: string) => string,
    options?: { checkPassport?: boolean }
): Record<string, string> => {
    const errors: Record<string, string> = {};

    if (typeof values.civilId === "string" && values.civilId.trim() && !hasValidExpiryDate(values.civilIdExpiryDate)) {
        errors.civilIdExpiryDate = t("guard_module.civil_id_expiry_required_when_id");
    }

    if (
        typeof values.drivingLicence === "string" &&
        values.drivingLicence.trim() &&
        !hasValidExpiryDate(values.drivingLicenceExpiryDate)
    ) {
        errors.drivingLicenceExpiryDate = t("guard_module.driving_licence_expiry_required_when_id");
    }

    if (
        options?.checkPassport &&
        typeof values.passportNumber === "string" &&
        values.passportNumber.trim() &&
        !hasValidExpiryDate(values.passportExpiryDate)
    ) {
        errors.passportExpiryDate = t("guard_module.passport_expiry_required_when_id");
    }

    return errors;
};

export const getGuardWeekOffDaysErrors = (
    values: { weekOffDays?: number[] },
    t: (key: string) => string
): Record<string, string> => {
    const days = values.weekOffDays ?? [];
    if (days.length > MAX_WEEK_OFF_DAYS) {
        return { weekOffDays: t("guard_module.weekoff_max_days_exceeded") };
    }
    return {};
};

const zodIssuesToFieldErrors = (error: unknown): Record<string, string> => {
    const issues = (error as { issues?: { path: (string | number)[]; message: string }[] })?.issues ?? [];
    return issues.reduce<Record<string, string>>((acc, issue) => {
        const field = issue.path?.[0];
        if (field !== undefined && field !== null) {
            acc[String(field)] = issue.message;
        }
        return acc;
    }, {});
};

export const createGuardFormValidator = <T extends Record<string, unknown> = Record<string, unknown>>(
    schema: ZodSchema,
    t: (key: string) => string,
    options?: { checkPassport?: boolean; includePassportInPair?: boolean }
) => {
    return async (values: T) => {
        const conditionalErrors = {
            ...getGuardConditionalPairErrors(values as GuardConditionalPairValues, t, {
                includePassportInPair: options?.includePassportInPair ?? true,
            }),
            ...getGuardConditionalExpiryErrors(values as GuardConditionalExpiryValues, t, {
                checkPassport: options?.checkPassport ?? true,
            }),
            ...getGuardWeekOffDaysErrors(values as { weekOffDays?: number[] }, t),
        };

        try {
            schema.parse(values);
            return conditionalErrors;
        } catch (error: unknown) {
            return { ...zodIssuesToFieldErrors(error), ...conditionalErrors };
        }
    };
};
