export const getGuardPasswordValidationError = (
    value: string | undefined | null,
    t: (key: string) => string
): string | undefined => {
    const password = (value ?? "").trim();

    if (password.length < 8) {
        return t("guard_module.password_min");
    }
    if (password.length > 20) {
        return t("guard_module.password_max");
    }
    if (!/[A-Z]/.test(password)) {
        return t("guard_module.password_uppercase");
    }
    if (!/[a-z]/.test(password)) {
        return t("guard_module.password_lowercase");
    }
    if (!/\d/.test(password)) {
        return t("guard_module.password_number");
    }
    if (!/[^A-Za-z0-9]/.test(password)) {
        return t("guard_module.password_special");
    }

    return undefined;
};
