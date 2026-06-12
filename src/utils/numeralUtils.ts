import moment from "moment";

/**
 * Utility functions for converting between Arabic and English numerals
 * Used across date pickers, time inputs, and other components
 */

const EASTERN_ARABIC_NUMERAL_LANGUAGES = new Set(["ar", "ur"]);

/**
 * Convert Western numerals (0-9) to Arabic numerals (٠-٩)
 * @param str - String containing Western numerals
 * @param lng - Current language code
 * @returns String with Arabic numerals if language is Arabic or Urdu, otherwise original string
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
   if (!lng) return formatted;
   if (EASTERN_ARABIC_NUMERAL_LANGUAGES.has(lng)) {
      return convertToArabicNumerals(formatted, lng);
   }
   return formatted;
};

const DURATION_UNIT_ABBREVS: Record<string, { hour: string; minute: string }> = {
   en: { hour: "h", minute: "m" },
   de: { hour: "h", minute: "m" },
   ar: { hour: "س", minute: "د" },
   hi: { hour: "घं", minute: "मि" },
   ur: { hour: "گھ", minute: "م" },
};

const resolveIntlLocale = (lng?: string | null): string => {
   switch (lng) {
      case "ar":
         return "ar";
      case "de":
         return "de";
      case "hi":
         return "hi";
      case "ur":
         return "ur-PK";
      default:
         return "en";
   }
};

/**
 * Format minutes as localized hours + minutes (e.g. `02h 05m`, Arabic/Hindi/Urdu numerals when applicable).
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
   const formatter = new Intl.NumberFormat(resolveIntlLocale(lng), { minimumIntegerDigits: 2 });
   const formatted = `${formatter.format(hours)}${units.hour} ${formatter.format(mins)}${units.minute}`;

   if (lng === "ur") {
      return convertToArabicNumerals(formatted, lng);
   }
   return formatted;
};
