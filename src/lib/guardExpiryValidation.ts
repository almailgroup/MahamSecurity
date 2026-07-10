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

export const hasGuardMobileSubscriberDigits = hasMobileSubscriberDigits;

/** Treat dial-code-only phone input (e.g. "+965") as empty for validation/API. */
export const normalizeGuardMobileValue = (value: unknown): string | undefined => {
    if (!hasMobileSubscriberDigits(value)) return undefined;
    return String(value).trim();
};

/** Use null on update to explicitly clear a previously saved mobile number. */
export const resolveGuardMobileForUpdate = (value: unknown): string | null => {
    return normalizeGuardMobileValue(value) ?? null;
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

const isEitherOrEmailMobileMessage = (message: string): boolean => {
    const normalized = message.toLowerCase();
    return normalized.includes("email or mobile") || normalized.includes("email_or_mobile");
};

const isLegacyEmailOrMobileRequiredMessage = (message: string): boolean => {
    if (isEitherOrEmailMobileMessage(message)) {
        return false;
    }
    const normalized = message.toLowerCase();
    return (
        normalized.includes("email_required") ||
        (normalized.includes("email") && normalized.includes("required")) ||
        ((normalized.includes("mobile") || normalized.includes("phone")) && normalized.includes("required"))
    );
};

const isEitherOrCivilPassportMessage = (message: string): boolean => {
    const normalized = message.toLowerCase();
    return normalized.includes("civil id or passport") || normalized.includes("civil_id_or_passport");
};

const isLegacyCivilOrPassportRequiredMessage = (message: string): boolean => {
    if (isEitherOrCivilPassportMessage(message)) {
        return false;
    }
    const normalized = message.toLowerCase();
    return (
        normalized.includes("civil_id_required") ||
        normalized.includes("passport_number_required") ||
        (normalized.includes("civil") && normalized.includes("required")) ||
        (normalized.includes("passport") && normalized.includes("required"))
    );
};

const collectTranslatedMessages = (translate: (key: string) => string, keys: string[]): string[] =>
    keys
        .map((key) => translate(key))
        .filter(
            (message): message is string =>
                typeof message === "string" && message.length > 0 && !message.includes("guard_module.")
        );

const matchesLegacyContactError = (message: string, translate: (key: string) => string): boolean => {
    if (!message || isEitherOrEmailMobileMessage(message)) {
        return false;
    }
    const knownLegacy = collectTranslatedMessages(translate, [
        "guard_module.email_required",
        "guard_module.phone_required",
        "guard_module.mobile_required",
    ]);
    return knownLegacy.includes(message) || isLegacyEmailOrMobileRequiredMessage(message);
};

const matchesLegacyIdentityError = (message: string, translate: (key: string) => string): boolean => {
    if (!message || isEitherOrCivilPassportMessage(message)) {
        return false;
    }
    const knownLegacy = collectTranslatedMessages(translate, [
        "guard_module.passport_number_required",
        "guard_module.passport_expiry_required",
    ]);
    return knownLegacy.includes(message) || isLegacyCivilOrPassportRequiredMessage(message);
};

/** Prefer either-or pair messages over legacy per-field required text (client + API errors). */
export const normalizeGuardPairFieldErrors = (
    errors: Record<string, string>,
    t: (key: string) => string,
    options?: { includePassportInPair?: boolean }
): Record<string, string> => {
    const next = { ...errors };
    const includePassportInPair = options?.includePassportInPair ?? true;

    const emailMessage = next.email;
    const mobileMessage = next.mobile;
    if (
        (emailMessage && mobileMessage) ||
        (emailMessage && matchesLegacyContactError(emailMessage, t)) ||
        (mobileMessage && matchesLegacyContactError(mobileMessage, t))
    ) {
        const message = t("guard_module.email_or_mobile_required");
        next.email = message;
        next.mobile = message;
    }

    const civilIdMessage = next.civilId;
    const passportMessage = next.passportNumber;
    if (
        (civilIdMessage && passportMessage) ||
        (civilIdMessage && matchesLegacyIdentityError(civilIdMessage, t)) ||
        (passportMessage && matchesLegacyIdentityError(passportMessage, t))
    ) {
        const message = t("guard_module.civil_id_or_passport_required");
        next.civilId = message;
        if (includePassportInPair) {
            next.passportNumber = message;
        } else {
            delete next.passportNumber;
        }
    }

    return next;
};

const mergeGuardFormValidationErrors = (
    values: GuardConditionalPairValues,
    fieldErrors: Record<string, string>,
    t: (key: string) => string,
    options?: { checkPassport?: boolean; includePassportInPair?: boolean }
): Record<string, string> => {
    const pairErrors = getGuardConditionalPairErrors(values, t, {
        includePassportInPair: options?.includePassportInPair ?? true,
    });
    const expiryErrors = getGuardConditionalExpiryErrors(values as GuardConditionalExpiryValues, t, {
        checkPassport: options?.checkPassport ?? true,
    });
    const weekOffErrors = getGuardWeekOffDaysErrors(values as { weekOffDays?: number[] }, t);

    return normalizeGuardPairFieldErrors(
        { ...fieldErrors, ...expiryErrors, ...weekOffErrors, ...pairErrors },
        t,
        { includePassportInPair: options?.includePassportInPair ?? true }
    );
};

export const createGuardFormValidator = <T extends Record<string, unknown> = Record<string, unknown>>(
    schema: ZodSchema,
    t: (key: string) => string,
    options?: { checkPassport?: boolean; includePassportInPair?: boolean }
) => {
    return async (values: T) => {
        let fieldErrors: Record<string, string> = {};

        try {
            schema.parse(values);
        } catch (error: unknown) {
            fieldErrors = zodIssuesToFieldErrors(error);
        }

        return mergeGuardFormValidationErrors(
            values as GuardConditionalPairValues,
            fieldErrors,
            t,
            options
        );
    };
};
