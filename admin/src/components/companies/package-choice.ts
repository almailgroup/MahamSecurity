import type { Translator } from "@/i18n/translate";
import { formatKwd } from "@/lib/companies/format";
import type { PackageSummary } from "@/lib/companies/model";

/** "Gold · KWD 120.000 · up to 150 employees · 15 sites" for the package select. */
export function packageOptions(packages: PackageSummary[], i18n: Pick<Translator, "t" | "intlLocale">) {
  return packages.map((entry) => ({
    value: entry.id,
    label: i18n.t("companies.form.packageOption", {
      title: entry.title,
      price: formatKwd(entry.amount, i18n.intlLocale),
      employees: entry.guardLimit,
      sites: entry.siteLimit,
    }),
  }));
}
