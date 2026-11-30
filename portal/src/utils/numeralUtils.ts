import moment from "moment";

/**
 * Locale-aware digit shaping for en, ar, hi, ur, ne, ta.
 * Use `formatLocalizedNumber` for numeric values; `localizeDigitString` for mixed strings (dates).
 */

const EASTERN_ARABIC_NUMERAL_LANGUAGES = new Set(["ar", "ur"]);
const DEVANAGARI_NUMERAL_LANGUAGES = new Set(["hi", "ne"]);
const TAMIL_NUMERAL_LANGUAGES = new Set(["ta"]);

const LATIN_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
const TAMIL_DIGITS = ["௦", "௧", "௨", "௩", "௪", "௫", "௬", "௭", "௮", "௯"];

export const resolveIntlLocale = (lng?: string | null): string => {
   switch (lng) {
      case "ar":
         return "ar";
      case "hi":
         return "hi";
      case "ur":
         return "ur-PK";
      case "ne":
         return "ne";
      case "ta":
         return "ta";
      default:
         return "en";
   }
};

/** Intl numbering system per UI language. */
export const resolveIntlNumberingSystem = (lng?: string | null): Intl.NumberFormatOptions["numberingSystem"] => {
   if (DEVANAGARI_NUMERAL_LANGUAGES.has(lng ?? "")) return "deva";
   if (TAMIL_NUMERAL_LANGUAGES.has(lng ?? "")) return "tamldec";
   if (EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng ?? "")) return "arab";
   return "latn";
};

const buildIntlNumberFormatOptions = (
   lng?: string | null,
   options?: Intl.NumberFormatOptions
): Intl.NumberFormatOptions => {
   const numberingSystem = resolveIntlNumberingSystem(lng);
   return {
      ...options,
      numberingSystem: options?.numberingSystem ?? numberingSystem,
      useGrouping: options?.useGrouping ?? false,
   };
};

const replaceDigits = (str: string, from: string[], to: string[]): string => {
   let converted = str;
   for (let i = 0; i < from.length; i++) {
      converted = converted.replace(new RegExp(from[i], "g"), to[i]);
   }
   return converted;
};

/**
 * Convert Western numerals (0-9) to Eastern Arabic numerals (٠-٩) for ar/ur strings.
 */
export const convertToArabicNumerals = (str: string, lng: string): string => {
   if (!EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) return str;
   return replaceDigits(str, LATIN_DIGITS, ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"]);
};

/**
 * Convert locale numerals back to Western numerals (0-9) for APIs / form values.
 */
export const convertToEnglishNumerals = (str: string, lng: string): string => {
   if (DEVANAGARI_NUMERAL_LANGUAGES.has(lng)) {
      return str.replace(/[\u0966-\u096f]/g, (ch) => String(ch.charCodeAt(0) - 0x0966));
   }

   if (TAMIL_NUMERAL_LANGUAGES.has(lng)) {
      return str.replace(/[\u0be6-\u0bef]/g, (ch) => String(ch.charCodeAt(0) - 0x0be6));
   }

   if (!EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) return str;

   return replaceDigits(str, ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"], LATIN_DIGITS);
};

/**
 * Localize digits inside any string (dates, times, IDs).
 */
export const localizeDigitString = (str: string, lng?: string | null): string => {
   if (!lng || !str) return str;
   if (EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) {
      return convertToArabicNumerals(str, lng);
   }
   if (DEVANAGARI_NUMERAL_LANGUAGES.has(lng)) {
      return replaceDigits(str, LATIN_DIGITS, DEVANAGARI_DIGITS);
   }
   if (TAMIL_NUMERAL_LANGUAGES.has(lng)) {
      return replaceDigits(str, LATIN_DIGITS, TAMIL_DIGITS);
   }
   return str;
};

/**
 * Format a number for display in the active locale.
 */
export const formatLocalizedNumber = (
   value: number | string,
   lng?: string | null,
   options?: Intl.NumberFormatOptions
): string => {
   const num = typeof value === "number" ? value : Number(value);
   if (Number.isFinite(num)) {
      const formatted = new Intl.NumberFormat(
         resolveIntlLocale(lng),
         buildIntlNumberFormatOptions(lng, options)
      ).format(num);
      // Ensure digit shaping even if the runtime Intl locale lacks the numbering system.
      return localizeDigitString(formatted, lng);
   }
   return localizeDigitString(String(value), lng);
};

/** Table row # column: 1-based index with pagination offset. */
export const formatTableRowIndex = (
   rowIndex: number,
   limit: number,
   currentPage: number,
   lng?: string | null
): string => formatLocalizedNumber(rowIndex + 1 + limit * (currentPage - 1), lng);

/**
 * Get localized AM/PM text based on language
 */
export const getLocalizedPeriods = (lng: string) => {
   if (lng === "ar" || lng === "ur") {
      return {
         AM: "ص",
         PM: "م",
      };
   }
   return {
      AM: "AM",
      PM: "PM",
   };
};

/**
 * Convert time period (AM/PM) to localized format
 */
export const localizePeriod = (period: string, lng: string): string => {
   const periods = getLocalizedPeriods(lng);
   return periods[period as keyof typeof periods] || period;
};

export const formatYear = (year: number) => {
   return moment(year.toString(), "YYYY").format("YYYY");
};

/**
 * Apply locale-specific digit shaping to an already-formatted date/time string.
 */
export const localizeFormattedDateDigits = (formatted: string, lng: string | undefined | null): string => {
   return localizeDigitString(formatted, lng);
};

/** Display date in DD/MM/YYYY with locale-appropriate digits. */
export const formatLocalizedDdMmYyyy = (date: Date, lng?: string | null): string => {
   if (!date || !moment(date).isValid()) return "";
   return localizeDigitString(moment(date).format("DD/MM/YYYY"), lng);
};

/** Localize DD/MM/YYYY-style placeholders for non-Latin locales. */
export const localizeDatePlaceholder = (placeholder: string, lng?: string | null): string => {
   return localizeDigitString(placeholder, lng);
};

const DURATION_UNIT_ABBREVS: Record<string, { hour: string; minute: string }> = {
   en: { hour: "h", minute: "m" },
   ar: { hour: "س", minute: "د" },
   hi: { hour: "घं", minute: "मि" },
   ur: { hour: "گھ", minute: "م" },
   ne: { hour: "घ", minute: "मि" },
   ta: { hour: "மணி", minute: "நிமி" },
};

/**
 * Format minutes as localized hours + minutes (e.g. `02h 05m`).
 */
export const formatMinutesAsHoursAndMinutes = (
   minutes?: number | null,
   lng?: string | null,
   emptyLabel = "-"
): string => {
   if (!minutes || minutes === 0) return emptyLabel;

   const hours = Math.floor(minutes / 60);
   const mins = minutes % 60;
   const units = DURATION_UNIT_ABBREVS[lng ?? "en"] ?? DURATION_UNIT_ABBREVS.en;
   const formatted = `${formatLocalizedNumber(hours, lng, { minimumIntegerDigits: 2 })}${units.hour} ${formatLocalizedNumber(mins, lng, { minimumIntegerDigits: 2 })}${units.minute}`;

   return formatted;
};
