/** App currency: Kuwaiti Dinar (ISO 4217: KWD). */
export const APP_CURRENCY_CODE = "KWD";
export const APP_CURRENCY_SYMBOL = "KWD";

/** Prefix amount with Kuwaiti Dinar symbol, e.g. `KWD 10.500`. */
export function formatAppCurrency(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") {
    return `${APP_CURRENCY_SYMBOL} 0`;
  }
  return `${APP_CURRENCY_SYMBOL} ${amount}`;
}
