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
