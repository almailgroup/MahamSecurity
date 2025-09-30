export const fallbackLng = "en";
export const languages: string[] = [fallbackLng, "de", "ar"];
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
