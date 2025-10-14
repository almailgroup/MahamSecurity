// server-i18n.ts
import { cookieName, fallbackLng, getOptions } from "./settings";
import { createInstance } from "i18next";
import resourcesToBackend from "i18next-resources-to-backend";
import { cookies } from "next/headers";
import { initReactI18next } from "react-i18next/initReactI18next";

const initI18next = async (lng?: string | string[], ns?: any | string[]) => {
   const cookieObj = await cookies();
   const cookieLng = cookieObj.get(cookieName)?.value;
   const resolvedLng = Array.isArray(lng) ? lng[0] : lng || cookieLng || fallbackLng; // Prioritize cookie

   const i18nInstance = createInstance();
   await i18nInstance
      .use(initReactI18next)
      .use(
         resourcesToBackend(
            (language: string, namespace: string = "translation") => import(`./locales/${language}/${namespace}.json`)
         )
      )
      .init(getOptions(resolvedLng, ns));
   return i18nInstance;
};

export async function useTranslation(
   lng?: string | readonly string[] | null,
   ns?: string | string[],
   options: {
      keyPrefix?: string;
   } = {}
) {
   // Ensure lng is always a string
   const resolvedLng = Array.isArray(lng) ? lng[0] : lng || undefined;

   const i18nextInstance = await initI18next(resolvedLng, ns);
   return {
      t: i18nextInstance.getFixedT(resolvedLng, Array.isArray(ns) ? ns[0] : ns, options.keyPrefix),
      i18n: i18nextInstance,
   };
}
