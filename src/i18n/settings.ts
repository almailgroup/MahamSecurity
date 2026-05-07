export const fallbackLng = "en";
export const languages: string[] = [fallbackLng, "de", "ar", "hi", "ur"];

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
