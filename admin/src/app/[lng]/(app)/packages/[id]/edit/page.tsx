import { Package } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { packageAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";
import { loadPackage } from "@/server/companies";

import { PackageForm } from "../../package-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const loaded = isObjectId(id) ? await loadPackage(id) : null;
  const name = loaded?.ok && loaded.value ? loaded.value.title : "";
  return { title: name ? t("packages.form.editTitle", { name }) : t("pages.packages.title") };
}

/** There is no "get one package" endpoint: the page reads the list and picks this one. */
export default async function EditPackagePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(packageAccess.edit);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const backHref = safeReturnPath(firstParam((await searchParams).from), localizePath(locale, "/packages"));
  const backLink = (
    <AreaLink href={backHref} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("pages.packages.title")}
    </AreaLink>
  );

  const loaded = isObjectId(id) ? await loadPackage(id) : { ok: true as const, value: null };
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const entry = loaded.value;
  if (!entry) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={Package}>{t("packages.form.notFound")}</EmptyState>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {backLink}
      <PageHeader title={t("packages.form.editTitle", { name: entry.title })} description={t("packages.form.intro")} />
      <PackageForm entry={entry} backHref={backHref} />
    </div>
  );
}
