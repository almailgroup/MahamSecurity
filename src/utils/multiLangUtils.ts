export type LangKey = "en" | "hi" | "ar" | "ur";

export const LANG_TABS: { key: LangKey; label: string; fullLabel: string }[] = [
  { key: "en", label: "EN", fullLabel: "English" },
  { key: "hi", label: "HI", fullLabel: "Hindi" },
  { key: "ar", label: "AR", fullLabel: "Arabic" },
  { key: "ur", label: "UR", fullLabel: "Urdu" },
];

export const resolveMultiLang = (val: any): Record<LangKey, string> => {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return { en: val.en ?? "", hi: val.hi ?? "", ar: val.ar ?? "", ur: val.ur ?? "" };
  }
  const asString = typeof val === "string" ? val : "";
  return { en: asString, hi: asString, ar: asString, ur: asString };
};

export const getLocalizedText = (val: any, lng?: string): string => {
  if (!val) return "-";
  if (typeof val === "string") return val.trim() || "-";
  if (typeof val === "object") {
    const normalizedLng =
      lng && ["en", "hi", "ar", "ur"].includes(lng.split("-")[0]) ? lng.split("-")[0] : "en";
    return (
      val[normalizedLng]?.trim() ||
      val.en?.trim() ||
      val.hi?.trim() ||
      val.ar?.trim() ||
      val.ur?.trim() ||
      "-"
    );
  }
  return "-";
};
