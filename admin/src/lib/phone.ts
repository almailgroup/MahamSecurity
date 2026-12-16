/**
 * Mobile numbers as the backend stores them: the dial code, a space, then the digits
 * (`+965 50001234`), the same format the old portal sends.
 */

export type Country = { region: string; dial: string };

/** Kuwait first (the default), then the Gulf, then other countries Maham staff come from. */
export const countries: readonly Country[] = [
  { region: "KW", dial: "965" },
  { region: "SA", dial: "966" },
  { region: "AE", dial: "971" },
  { region: "QA", dial: "974" },
  { region: "BH", dial: "973" },
  { region: "OM", dial: "968" },
  { region: "EG", dial: "20" },
  { region: "JO", dial: "962" },
  { region: "LB", dial: "961" },
  { region: "SY", dial: "963" },
  { region: "IQ", dial: "964" },
  { region: "IN", dial: "91" },
  { region: "PK", dial: "92" },
  { region: "BD", dial: "880" },
  { region: "NP", dial: "977" },
  { region: "LK", dial: "94" },
  { region: "PH", dial: "63" },
  { region: "GB", dial: "44" },
  { region: "US", dial: "1" },
];

export const defaultCountry: Country = countries[0]!;

/** 6 to 15 digits after the dial code (E.164 allows 15 in all). */
export const MOBILE_DIGITS = /^\d{6,15}$/;

export function digitsOnly(value: string): string {
  return value.replace(/[\s()-]/g, "");
}

export function formatMobile(dial: string, digits: string): string {
  return `+${dial.replace(/^\+/, "")} ${digitsOnly(digits)}`;
}

/** `+965 50001234` → { dial: "965", digits: "50001234" }. Unknown shapes keep everything as digits. */
export function splitMobile(stored: string): { dial: string; digits: string } {
  const match = /^\+?(\d{1,4})\s+(\d+)$/.exec(stored.trim());
  if (match) return { dial: match[1]!, digits: match[2]! };
  return { dial: defaultCountry.dial, digits: stored.replace(/\D/g, "") };
}

/** Country names in the page language, for the country code select. */
export function countryOptions(locale: string, extraDial?: string): { value: string; label: string }[] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    names = null;
  }
  const list = countries.map((country) => ({
    value: country.dial,
    label: `${names?.of(country.region) ?? country.region} (+${country.dial})`,
  }));
  if (extraDial && !countries.some((country) => country.dial === extraDial)) {
    list.push({ value: extraDial, label: `+${extraDial}` });
  }
  return list;
}

/** Shows only the end of an address: `f•••@example.com`, `+965 •••• 1234`. */
export function maskContact(value: string): string {
  if (value.includes("@")) {
    const [name = "", domain = ""] = value.split("@");
    return `${name.slice(0, 1)}•••@${domain}`;
  }
  const { dial, digits } = splitMobile(value);
  return `+${dial} •••• ${digits.slice(-4)}`;
}
