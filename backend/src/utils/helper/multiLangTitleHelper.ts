export type MultiLangTitle = {
  en: string;
  hi: string;
  ar: string;
  ur: string;
};

export const normalizeMultiLangTitle = (value: unknown): MultiLangTitle => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    return {
      en: String(obj.en ?? "").trim(),
      hi: String(obj.hi ?? "").trim(),
      ar: String(obj.ar ?? "").trim(),
      ur: String(obj.ur ?? "").trim(),
    };
  }

  const asString = typeof value === "string" ? value.trim() : "";
  return {
    en: asString,
    hi: asString,
    ar: asString,
    ur: asString,
  };
};

export const resolveLocalizedTitle = (value: unknown, lng?: string): string => {
  const normalized = normalizeMultiLangTitle(value);
  const key = (lng || "en").split("-")[0].toLowerCase();
  if (key === "en" || key === "hi" || key === "ar" || key === "ur") {
    return normalized[key] || normalized.en || normalized.hi || normalized.ar || normalized.ur || "";
  }
  return normalized.en || normalized.hi || normalized.ar || normalized.ur || "";
};

export const multiLangTitleSearchFilter = (search: string) => {
  const regex = { $regex: search, $options: "i" };
  return {
    $or: [
      { "title.en": regex },
      { "title.hi": regex },
      { "title.ar": regex },
      { "title.ur": regex },
    ],
  };
};
