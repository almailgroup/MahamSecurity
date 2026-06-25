"use client";

import { getOptions, languages } from "./settings";
import i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import resourcesToBackend from "i18next-resources-to-backend";
import { syncMomentLocale } from "@/helpers/timezoneHelper";
import { useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { initReactI18next, UseTranslationOptions, useTranslation as useTranslationOrg } from "react-i18next";

// client-i18n.tsx
const runsOnServerSide = typeof window === "undefined";
const userType = typeof window !== "undefined" ? window.location.pathname.split("/")[2] : undefined;
const cookieName = userType ? `${userType}-i18next` : "i18next";

i18next
   .use(initReactI18next)
   .use(LanguageDetector)
   .use(resourcesToBackend((language: string, namespace: string) => import(`./locales/${language}/${namespace}.json`)))
   .init({
      ...getOptions(),
      lng: undefined,
      detection: {
         order: ["cookie", "htmlTag", "navigator"],
         caches: [],
         lookupCookie: cookieName, // <- use user-specific cookie
         // cookieOptions: { path: '/' },
         excludeCacheFor: ["cookie", "localStorage"],
      },
      preload: runsOnServerSide ? languages : [],
   });

export function useTranslation(
   lng: string | string[] | undefined,
   ns?: string | string[],
   options?: UseTranslationOptions<string>
) {
   // const cookieName = "i18next";
   // Get user type from URL
   const userType = typeof window !== "undefined" ? window.location.pathname.split("/")[2] : undefined;
   // Make cookie per user
   const cookieName = userType ? `${userType}-i18next` : "i18next";
   const [cookies, setCookie] = useCookies([cookieName]);

   // Ensure lng is always a string
   const resolvedLng = Array.isArray(lng) ? lng[0] : lng;
   const ret = useTranslationOrg(ns, { ...options, lng: resolvedLng });
   const { i18n } = ret;

   if (runsOnServerSide && resolvedLng && i18n.resolvedLanguage !== resolvedLng) {
      i18n.changeLanguage(resolvedLng).catch((e) => console.error(e));
   } else {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const [activeLng, setActiveLng] = useState(i18n.resolvedLanguage);

      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(() => {
         if (activeLng === i18n.resolvedLanguage) return;
         setActiveLng(i18n.resolvedLanguage);
      }, [activeLng, i18n.resolvedLanguage]);

      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(() => {
         if (!resolvedLng || i18n.resolvedLanguage === resolvedLng) return;
         i18n.changeLanguage(resolvedLng).catch((e) => console.error(e));
      }, [resolvedLng, i18n]);

      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(() => {
         if (cookies[cookieName] !== resolvedLng) {
            setCookie(cookieName, resolvedLng, { path: "/" });
         }
      }, [resolvedLng, cookies[cookieName], setCookie, cookieName]);

      // Keep moment-timezone locale in sync with URL / i18n
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(() => {
         const targetLng = resolvedLng || i18n.resolvedLanguage;
         if (!targetLng) return;
         syncMomentLocale(targetLng);
      }, [resolvedLng, i18n.resolvedLanguage]);
   }
   return ret;
}

export { syncMomentLocale } from "@/helpers/timezoneHelper";
