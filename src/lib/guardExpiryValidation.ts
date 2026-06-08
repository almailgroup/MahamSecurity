import type { ZodSchema } from "zod";

export type GuardConditionalExpiryValues = {
    civilId?: string;
    civilIdExpiryDate?: Date | string | null;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: Date | string | null;
    passportNumber?: string;
    passportExpiryDate?: Date | string | null;
};

const hasValidExpiryDate = (value: unknown): boolean => {
    if (value === undefined || value === null || value === "") return false;
    const parsed = value instanceof Date ? value : new Date(String(value));
    return !Number.isNaN(parsed.getTime());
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

export const createGuardFormValidator = (
    schema: ZodSchema,
    t: (key: string) => string,
    options?: { checkPassport?: boolean }
) => {
    return async (values: GuardConditionalExpiryValues & Record<string, unknown>) => {
        const conditionalErrors = getGuardConditionalExpiryErrors(values, t, options);

        try {
            schema.parse(values);
            return conditionalErrors;
        } catch (error: unknown) {
            return { ...zodIssuesToFieldErrors(error), ...conditionalErrors };
        }
    };
};
