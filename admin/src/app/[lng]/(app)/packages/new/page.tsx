import { AreaLink } from "@/components/companies/area-link";
import { NoAccess } from "@/components/shell/no-access";
import { PageHeader } from "@/components/ui/page-header";
import { packageAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { firstParam, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";

import { PackageForm } from "../package-form";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("packages.form.addTitle") };
}

export default async function NewPackagePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(packageAccess.add);
  if (!access.allowed) return <NoAccess />;
  const { t, locale } = await getI18n();
  const backHref = safeReturnPath(firstParam((await searchParams).from), localizePath(locale, "/packages"));

  return (
    <div className="flex flex-col">
      <AreaLink href={backHref} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t("pages.packages.title")}
      </AreaLink>
      <PageHeader title={t("packages.form.addTitle")} description={t("packages.form.intro")} />
      <PackageForm backHref={backHref} />
    </div>
  );
}
