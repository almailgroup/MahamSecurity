import moment from "moment";

/**
 * Utility functions for converting between Arabic and English numerals
 * Used across date pickers, time inputs, and other components
 */

/**
 * Convert Western numerals (0-9) to Arabic numerals (٠-٩)
 * @param str - String containing Western numerals
 * @param lng - Current language code
 * @returns String with Arabic numerals if language is Arabic, otherwise original string
 */
export const convertToArabicNumerals = (str: string, lng: string): string => {
   if (lng !== "ar") return str;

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
   if (lng !== "ar") return str;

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
   if (lng === "ar") {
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
