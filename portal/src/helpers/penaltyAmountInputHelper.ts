export const PENALTY_AMOUNT_MAX = 99999.99;

const PENALTY_AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
/** Allow monthly salary amounts with up to 10 integer digits. */
const PENALTY_AMOUNT_MAX_INT_DIGITS = 10;

export type PenaltySalaryLimit = {
    hasSalary: boolean;
    monthlySalary: number;
    daysInMonth: number;
    maxPenaltyAmount: number;
};

/** Sanitize penalty input: digits + one decimal, max 2 fractional digits, capped to max amount digits. */
export function sanitizePenaltyAmountInput(raw: string): string {
    let value = raw.replace(/[^\d.]/g, "");
    const firstDot = value.indexOf(".");
    if (firstDot !== -1) {
        const intPart = value.slice(0, firstDot).slice(0, PENALTY_AMOUNT_MAX_INT_DIGITS);
        const fracPart = value.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
        value = fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart + (raw.endsWith(".") ? "." : "");
    } else {
        value = value.slice(0, PENALTY_AMOUNT_MAX_INT_DIGITS);
    }
    return value;
}

export function isPenaltyAmountFormatValid(amount: string): boolean {
    return PENALTY_AMOUNT_PATTERN.test(amount.trim());
}

export function isPenaltyAmountWithinRange(amount: string, maxAmount: number = PENALTY_AMOUNT_MAX): boolean {
    const trimmed = amount.trim();
    if (!isPenaltyAmountFormatValid(trimmed)) {
        return false;
    }
    const parsed = Number(trimmed);
    return parsed > 0 && parsed <= maxAmount;
}

/** Returns a localized validation message, or null when the amount is valid. */
export function getPenaltyAmountValidationError(
    amount: string,
    t: (key: string, ...args: any[]) => string,
    maxAmount: number = PENALTY_AMOUNT_MAX
): string | null {
    const trimmed = sanitizePenaltyAmountInput(amount).trim();
    if (!trimmed || trimmed === ".") {
        return t("penalty.amount_positive") || "Penalty amount must be greater than 0.";
    }
    if (!isPenaltyAmountFormatValid(trimmed)) {
        return t("penalty.amount_positive") || "Penalty amount must be greater than 0.";
    }
    const parsed = Number(trimmed);
    if (!(parsed > 0)) {
        return t("penalty.amount_positive") || "Penalty amount must be greater than 0.";
    }
    if (parsed > maxAmount) {
        return (
            t("penalty.amount_exceeds_monthly_salary", {
                max: Number(maxAmount).toFixed(2),
            }) ||
            t("penalty.amount_max") ||
            `Penalty amount cannot exceed employee monthly salary (${Number(maxAmount).toFixed(2)}).`
        );
    }
    return null;
}

export function getPenaltySalaryValidationError(
    amount: number,
    limit: PenaltySalaryLimit | null | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
): string | null {
    if (!limit || !limit.hasSalary || limit.maxPenaltyAmount <= 0) {
        return t("penalty.salary_required");
    }
    if (amount > limit.maxPenaltyAmount) {
        return t("penalty.amount_exceeds_monthly_salary", {
            max: Number(limit.maxPenaltyAmount).toFixed(2),
        });
    }
    return null;
}
