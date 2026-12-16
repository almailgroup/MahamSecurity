/** Only digits, at most `length` of them: what a code box keeps from what is typed or pasted. */
export function cleanCode(value: string, length: number): string {
  // Arabic-Indic and Persian digits become 0–9, so a phone keyboard in Arabic works too.
  const latin = value.replace(/[٠-٩۰-۹]/g, (digit) =>
    String((digit.charCodeAt(0) & 0xf) % 10),
  );
  return latin.replace(/\D/g, "").slice(0, length);
}

export function isCode(value: unknown, length: number): value is string {
  return typeof value === "string" && new RegExp(`^\\d{${length}}$`).test(value);
}
