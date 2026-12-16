import { NoAccess } from "@/components/shell/no-access";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, isObjectId, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { requireAccess } from "@/server/auth";
import { findSubAdmin } from "@/server/team";
import { loadRoleChoices } from "@/server/team-choices";

import { SubAdminForm } from "../../sub-admin-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const person = isObjectId(id) ? await findSubAdmin(id) : null;
  return { title: person ? t("subAdmins.form.editTitle", { name: person.name }) : t("pages.subAdmins.title") };
}

/** Edit a sub admin's details and role (not your own role). */
export default async function EditSubAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(featureAccess.subAdminEdit);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const base = localizePath(locale, "/sub-admins") as `/${string}`;
  const backHref = safeReturnPath(first((await searchParams).from), base);
  const back = (
    <div className="mb-4">
      <TeamLink href={backHref} icon="back" variant="ghost" size="md">
        {t("subAdmins.details.back")}
      </TeamLink>
    </div>
  );

  const person = isObjectId(id) ? await findSubAdmin(id) : null;
  if (person === undefined) {
    return (
      <>
        {back}
        <RetryError>{t("subAdmins.list.loadFailed")}</RetryError>
      </>
    );
  }
  if (person === null) {
    return (
      <>
        {back}
        <Notice kind="error">{t("subAdmins.details.notFound")}</Notice>
      </>
    );
  }

  const self = person.id === access.session.user.id;
  const roles = self ? [] : await loadRoleChoices(i18n);
  const createRoleHref = canAccess(access.viewer, featureAccess.roleAdd) ? localizePath(locale, "/roles/new") : null;

  return (
    <>
      {back}
      <PageHeader
        title={t("subAdmins.form.editTitle", { name: person.name || person.email })}
        description={t("subAdmins.form.editDescription")}
      />
      <SubAdminForm person={person} roles={roles} self={self} backHref={backHref} createRoleHref={createRoleHref} />
    </>
  );
}
