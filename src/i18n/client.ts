"use client";

import { getOptions, languages, cookieName } from "./settings";
import i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import resourcesToBackend from "i18next-resources-to-backend";
import moment from "moment";
import { useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { initReactI18next, UseTranslationOptions, useTranslation as useTranslationOrg } from "react-i18next";
// @ts-ignore
import "moment/locale/de";
// @ts-ignore
import "moment/locale/ar";

// client-i18n.tsx

const runsOnServerSide = typeof window === "undefined";

i18next
  .use(initReactI18next)
  .use(LanguageDetector)
  .use(
    resourcesToBackend((language: string, namespace: string) =>
      import(`./locales/${language}/${namespace}.json`)
    )
  )
  .init({
    ...getOptions(),
    lng: undefined,
    detection: {
      order: ['cookie', 'htmlTag', 'navigator'],
      caches: ['cookie'],
      lookupCookie: 'i18next',
      cookieOptions: { path: '/' },
      excludeCacheFor: ['localStorage'], // <- key to block localStorage
    },
    preload: runsOnServerSide ? languages : [],
  });


export function useTranslation(lng: string | string[] | undefined, ns?: string | string[], options?: UseTranslationOptions<string>) {
  const cookieName = "i18next";
  const [cookies, setCookie] = useCookies([cookieName]);
  const ret = useTranslationOrg(ns, options);
  const { i18n } = ret;

  // Ensure lng is always a string
  const resolvedLng = Array.isArray(lng) ? lng[0] : lng;
  moment.locale(resolvedLng);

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
      if (cookies.i18next === resolvedLng) return;
      setCookie(cookieName, resolvedLng, { path: "/" });
    }, [resolvedLng, cookies.i18next, setCookie]);
  }
  return ret;
}
