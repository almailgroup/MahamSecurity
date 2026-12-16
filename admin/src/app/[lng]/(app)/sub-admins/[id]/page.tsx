import { NoAccess } from "@/components/shell/no-access";
import { EmailText } from "@/components/team/email-text";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, isObjectId, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { roleSummaryText } from "@/lib/team/role-summary-text";
import { summarizeRole } from "@/lib/team/roles";
import { requireAccess } from "@/server/auth";
import { findSubAdmin, loadPermissionGroups, loadRoleDetail } from "@/server/team";

import { SubAdminManage } from "./sub-admin-manage";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const person = isObjectId(id) ? await findSubAdmin(id) : null;
  return { title: person?.name || t("pages.subAdmins.title") };
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-outline pt-4 first:border-t-0 first:pt-0">
      <dt className="text-label font-medium text-fg-muted">{label}</dt>
      <dd className="text-body text-fg">{children}</dd>
    </div>
  );
}

/** One sub admin: details, what their role allows, and what can be done with the account. */
export default async function SubAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(pageAccess.subAdmins);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const base = localizePath(locale, "/sub-admins") as `/${string}`;
  const from = first((await searchParams).from);
  const backHref = safeReturnPath(from, base);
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

  const [groups, role] = await Promise.all([
    loadPermissionGroups(),
    person.roleId ? loadRoleDetail(person.roleId) : Promise.resolve(null),
  ]);
  const summary = role ? roleSummaryText(summarizeRole(role.permissionKeys, groups ?? []), t, intlLocale) : null;
  const self = person.id === access.session.user.id;
  const viewer = access.viewer;
  const here = `${base}/${person.id}${from ? `?from=${encodeURIComponent(backHref)}` : ""}`;
  const canEdit = canAccess(viewer, featureAccess.subAdminEdit);

  return (
    <>
      {back}
      <PageHeader title={person.name || person.email} />
      <div className="flex max-w-3xl flex-col gap-6">
        {self ? <Notice>{t("subAdmins.details.you")}</Notice> : null}
        <Section title={t("subAdmins.details.section")}>
          <dl className="flex flex-col gap-4">
            <Detail label={t("subAdmins.list.email")}>
              <EmailText email={person.email} />
            </Detail>
            <Detail label={t("subAdmins.list.mobile")}>
              <span dir="ltr" className="tabular-nums">
                {person.mobile}
              </span>
            </Detail>
            <Detail label={t("subAdmins.list.role")}>
              <span className="flex flex-col gap-1">
                <span className="font-semibold">
                  {person.roleName || role?.name || t("subAdmins.list.noRole")}
                  {role && !role.active ? ` (${t("roles.status.off")})` : ""}
                </span>
                {summary ? <span className="text-fg-muted">{summary}</span> : null}
              </span>
            </Detail>
            <Detail label={t("subAdmins.details.status")}>
              <StatusBadge tone={person.active ? "success" : "neutral"}>
                {person.active ? t("subAdmins.status.active") : t("subAdmins.status.off")}
              </StatusBadge>
            </Detail>
          </dl>
        </Section>
        <SubAdminManage
          person={{ id: person.id, name: person.name || person.email, email: person.email, active: person.active }}
          editHref={canEdit ? `${base}/${person.id}/edit?from=${encodeURIComponent(here)}` : null}
          listHref={backHref.startsWith(`${base}/`) ? base : backHref}
          canToggle={canEdit && !self}
          canPassword={canAccess(viewer, featureAccess.subAdminPassword) && !self}
          canDelete={canAccess(viewer, featureAccess.subAdminDelete) && !self}
        />
      </div>
    </>
  );
}
