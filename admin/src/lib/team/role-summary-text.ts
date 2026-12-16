import type { Translator } from "@/i18n/translate";

import type { RoleSummary } from "./roles";

/** "Companies, Packages and Support tickets" in the page language. */
export function joinNames(names: string[], intlLocale: string): string {
  try {
    return new Intl.ListFormat(intlLocale, { style: "long", type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

/** One plain sentence about what a role allows, e.g. "Can manage Companies; can see Support tickets." */
export function roleSummaryText(summary: RoleSummary | null, t: Translator["t"], intlLocale: string): string {
  if (!summary) return t("roles.summary.unknown");
  switch (summary.kind) {
    case "none":
      return t("roles.summary.none");
    case "full":
      return t("roles.summary.full");
    case "count":
      return t("roles.summary.count", { count: summary.count });
    case "areas": {
      const other = t("roles.summary.otherGroup");
      const names = (list: string[]) => joinNames(list.map((name) => name || other), intlLocale);
      if (summary.manage.length > 0 && summary.see.length > 0) {
        return t("roles.summary.manageAndSee", { manage: names(summary.manage), see: names(summary.see) });
      }
      if (summary.manage.length > 0) return t("roles.summary.manageOnly", { manage: names(summary.manage) });
      return t("roles.summary.seeOnly", { see: names(summary.see) });
    }
  }
}
