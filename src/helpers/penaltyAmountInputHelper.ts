export const PENALTY_AMOUNT_MAX = 99999.99;

const PENALTY_AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

export type PenaltySalaryLimit = {
    hasSalary: boolean;
    monthlySalary: number;
    daysInMonth: number;
    maxPenaltyAmount: number;
};

/** Sanitize penalty input: digits + one decimal, max 2 fractional digits, no "--". */
export function sanitizePenaltyAmountInput(raw: string): string {
    let value = raw.replace(/[^\d.]/g, "");
    const firstDot = value.indexOf(".");
    if (firstDot !== -1) {
        const intPart = value.slice(0, firstDot);
        const fracPart = value.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
        value = fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart + (raw.endsWith(".") ? "." : "");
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

export function getPenaltySalaryValidationError(
    amount: number,
    limit: PenaltySalaryLimit | null | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
): string | null {
    if (!limit || !limit.hasSalary || limit.maxPenaltyAmount <= 0) {
        return t("penalty.salary_required");
    }
    if (amount > limit.maxPenaltyAmount) {
        return t("penalty.amount_exceeds_daily_salary", {
            max: Number(limit.maxPenaltyAmount).toFixed(2),
        });
    }
    return null;
}
