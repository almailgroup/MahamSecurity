export const PENALTY_AMOUNT_MAX = 99999.99;

const PENALTY_AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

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

export function isPenaltyAmountWithinRange(amount: string): boolean {
    const trimmed = amount.trim();
    if (!isPenaltyAmountFormatValid(trimmed)) {
        return false;
    }
    const parsed = Number(trimmed);
    return parsed > 0 && parsed <= PENALTY_AMOUNT_MAX;
}
