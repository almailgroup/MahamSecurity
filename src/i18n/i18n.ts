import i18next from "i18next";
import Backend from "i18next-fs-backend";
import middleware from "i18next-http-middleware";
import path from "path";

export const fallbackLng = "en";
export const languages = [
  "en",
  "ar",
  "hi",
  "ur",
  // "ne", // Nepali — temporarily disabled
  // "ta", // Tamil — temporarily disabled
];
export const cookieName = "i18next";
export const defaultNS = "translation";

export const initI18n = async () => {
    await i18next
        .use(Backend)
        .use(middleware.LanguageDetector)
        .init({
            backend: {
                loadPath: path.join(process.cwd(), "src/i18n/locales/{{lng}}/{{ns}}.json"),
            },
            fallbackLng: fallbackLng,
            supportedLngs: languages,
            preload: languages,
            ns: ["translation", "validation"],
            defaultNS,
            fallbackNS: defaultNS,
            detection: {
                // Portal sends custom `lang` header (en|ar|hi|ur) — ne|ta temporarily disabled
                // was: en|ar|hi|ur|ne|ta
                order: ["header"],
                lookupCookie: "i18next",
                lookupHeader: "lang",
                caches: ["cookie"],
            },
            interpolation: {
                escapeValue: false,
            },
            initImmediate: false
        });

    return i18next;
};

export const t = (key: string, ns: string = "translation", options = {}) => {
    return i18next.t(key, { lng: i18next.language, ns, ...options });
};
