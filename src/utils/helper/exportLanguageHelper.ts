import { Request } from "express";
import { fallbackLng, languages } from "../../i18n/i18n";

/** Prefer portal `lang` header over i18next detector default (`en`). */
export const resolveExportLanguage = (req: Request): string => {
  const raw = (req.headers.lang || req.language || fallbackLng).toString();
  const lng = raw.split(",")[0].trim().split("-")[0].toLowerCase();
  return (languages as string[]).includes(lng) ? lng : fallbackLng;
};

export const getExportT = (req: Request, lng?: string) => {
  const language = lng || resolveExportLanguage(req);
  if (typeof req.i18n?.getFixedT === "function") {
    return req.i18n.getFixedT(language, "translation");
  }
  return (key: string, options?: Record<string, unknown>) =>
    String(req.t(key, { ...(options as object), lng: language } as any));
};

export const isRtlLanguage = (lng: string): boolean => {
  const base = (lng || "").split("-")[0].toLowerCase();
  return base === "ar" || base === "ur";
};

/** ASCII-only timestamp for Content-Disposition (localized moment digits break HTTP headers). */
export const exportFileTimestamp = (): string => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};
