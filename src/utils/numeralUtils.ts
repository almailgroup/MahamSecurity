import moment from "moment";

/**
 * Locale-aware digit shaping for en, ar, hi, ur.
 * Use `formatLocalizedNumber` for numeric values; `localizeDigitString` for mixed strings (dates).
 */

const EASTERN_ARABIC_NUMERAL_LANGUAGES = new Set(["ar", "ur"]);

export const resolveIntlLocale = (lng?: string | null): string => {
   switch (lng) {
      case "ar":
         return "ar";
      case "hi":
         return "hi";
      case "ur":
         return "ur-PK";
      default:
         return "en";
   }
};

/** Intl numbering system per UI language (Arabic-Indic, Devanagari, or Latin). */
export const resolveIntlNumberingSystem = (lng?: string | null): Intl.NumberFormatOptions["numberingSystem"] => {
   if (lng === "hi") return "deva";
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

/**
 * Convert Western numerals (0-9) to Eastern Arabic numerals (٠-٩) for ar/ur strings.
 */
export const convertToArabicNumerals = (str: string, lng: string): string => {
   if (!EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) return str;

   const arabicNumbers = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
   const englishNumbers = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

   let converted = str;
   for (let i = 0; i < englishNumbers.length; i++) {
      const regex = new RegExp(englishNumbers[i], "g");
      converted = converted.replace(regex, arabicNumbers[i]);
   }
   return converted;
};

/**
 * Convert Arabic numerals (٠-٩) to Western numerals (0-9)
 * @param str - String containing Arabic numerals
 * @param lng - Current language code
 * @returns String with Western numerals if language is Arabic, otherwise original string
 */
export const convertToEnglishNumerals = (str: string, lng: string): string => {
   if (lng === "hi") {
      return str.replace(/[\u0966-\u096f]/g, (ch) => String(ch.charCodeAt(0) - 0x0966));
   }

   if (!EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) return str;

   const arabicNumbers = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
   const englishNumbers = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

   let converted = str;
   for (let i = 0; i < arabicNumbers.length; i++) {
      const regex = new RegExp(arabicNumbers[i], "g");
      converted = converted.replace(regex, englishNumbers[i]);
   }
   return converted;
};

/**
 * Localize digits inside any string (dates, times). en keeps Western digits; ar/ur → Eastern Arabic; hi → Devanagari.
 */
export const localizeDigitString = (str: string, lng?: string | null): string => {
   if (!lng || !str) return str;
   if (EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) {
      return convertToArabicNumerals(str, lng);
   }
   if (lng === "hi") {
      return str.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)));
   }
   return str;
};

/**
 * Format a number for display in the active locale (en, ar, hi, ur).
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
      if (EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng ?? "")) {
         return convertToArabicNumerals(formatted, lng!);
      }
      return formatted;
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
 * @param lng - Current language code
 * @returns Object with AM and PM in appropriate language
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
 * @param period - AM or PM
 * @param lng - Current language code
 * @returns Localized period text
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
 * Arabic/Hindi rely on moment postformat when locale is set; Urdu needs explicit conversion.
 */
export const localizeFormattedDateDigits = (formatted: string, lng: string | undefined | null): string => {
   return localizeDigitString(formatted, lng);
};

/** Display date in DD/MM/YYYY with locale-appropriate digits (en/ar/hi/ur). */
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
