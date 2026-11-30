export const fallbackLng = "en";
export const languages: string[] = [
  fallbackLng,
  "ar",
  "hi",
  "ur",
  // "ne", // Nepali — temporarily disabled
  // "ta", // Tamil — temporarily disabled
];

/** Resolve URL/cookie language to a supported locale (unsupported codes → `en`). */
export function normalizeAppLanguage(lng?: string | null): string {
   if (!lng) return fallbackLng;
   return languages.includes(lng) ? lng : fallbackLng;
}

/** Locales that use RTL layout (document `dir`, mirrored chrome, pickers). */
const RTL_LANGUAGE_CODES = new Set(["ar", "ur"]);

export function isRtlLanguage(lng: string | undefined | null): boolean {
   if (!lng) return false;
   return RTL_LANGUAGE_CODES.has(lng);
}
export const defaultNS = "translation";
export const cookieName: string = "i18next"; // Example cookie name

export interface I18nOptions {
   fallbackLng: string;
   supportedLngs: string[];
   lng: string;
   fallbackNS: string;
   defaultNS: string;
   ns: string | string[];
}

export const getOptions = (lng: string = fallbackLng, ns: string | string[] = defaultNS): I18nOptions => {
   return {
      fallbackLng,
      supportedLngs: languages,
      lng,
      fallbackNS: defaultNS,
      defaultNS,
      ns,
   };
};
