import { UserCheck } from "lucide-react";

import { Avatar } from "@/components/account/avatar";
import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess, type PanelName } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { safeZone } from "@/lib/companies/dates";
import { firstParam, isObjectId, pageCount, readListState, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { toSupervisorDetails } from "@/lib/people/person-details";
import { imageAddresses } from "@/server/companies";
import { requirePanelPage, requirePanelRule } from "@/server/panel";
import { loadActiveSiteChoices, loadSupervisorList, loadSupervisorRaw } from "@/server/people";

import { OnOffBadge, PeopleLink } from "./parts";
import { PersonManage } from "./person-manage";
import { PersonSections } from "./person-sections";
import { SupervisorList } from "./supervisor-list";

/** The Site supervisors page of either panel. Site management sees its own site's, read only. */
export async function SupervisorsScreen({ panel, searchParams }: { panel: PanelName; searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage(panel === "company" ? "companySupervisors" : "siteSupervisors");
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { viewer } = access;
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const site = firstParam(query.site);
  const filters = { ...readListState(query), site: panel === "company" && isObjectId(site) ? site : "" };
  const company = panel === "company";
  const [list, sites] = await Promise.all([loadSupervisorList(filters), company ? loadActiveSiteChoices() : Promise.resolve([])]);
  const base = localizePath(locale, company ? "/company/site-supervisors" : "/site/site-supervisors");
  const can = {
    open: canPanelAccess(viewer, peopleAccess.supervisorView, panel),
    edit: company && canPanelAccess(viewer, peopleAccess.supervisorEdit),
    add: company && canPanelAccess(viewer, peopleAccess.supervisorAdd),
  };
  const addHref = can.add ? `${base}/new` : null;
  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.supervisors")}
        description={company ? t("companyPeople.supervisors.intro") : t("companyPeople.supervisors.siteIntro")}
        note={list.ok ? t("companyPeople.supervisors.count", { count: list.meta.total }) : undefined}
        action={
          addHref ? (
            <PeopleLink href={addHref} icon="add">
              {t("companyPeople.supervisors.add")}
            </PeopleLink>
          ) : null
        }
      />
      {list.ok ? (
        <SupervisorList
          rows={list.rows}
          meta={list.meta}
          filters={filters}
          sites={sites}
          openBase={can.open ? base : null}
          editBase={can.edit ? base : null}
          addHref={addHref}
          totalPages={pageCount(list.meta.total, list.meta.limit)}
        />
      ) : (
        <RetryError>{errorText(list.error, t)}</RetryError>
      )}
    </div>
  );
}

/** One site supervisor (inventory §5.5), in either panel. */
export async function SupervisorDetailsScreen({
  panel,
  params,
  searchParams,
}: {
  panel: PanelName;
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requirePanelRule(panel, peopleAccess.supervisorView);
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { viewer, session } = access;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const company = panel === "company";
  const base = localizePath(locale, company ? "/company/site-supervisors" : "/site/site-supervisors");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.supervisors.back")}
    </PeopleLink>
  );
  const loaded = isObjectId(id) ? await loadSupervisorRaw(id) : ({ ok: true, value: null } as const);
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const person = toSupervisorDetails(loaded.value);
  if (!person) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={UserCheck}>{t("companyPeople.supervisors.notFound")}</EmptyState>
      </div>
    );
  }
  const can = {
    edit: company && canPanelAccess(viewer, peopleAccess.supervisorEdit),
    toggle: company && canPanelAccess(viewer, peopleAccess.supervisorEdit),
    delete: company && canPanelAccess(viewer, peopleAccess.supervisorDelete),
    password: company && canPanelAccess(viewer, peopleAccess.supervisorPassword),
    expiryNotice: false,
    leavePolicy: false,
  };
  const images = imageAddresses(person.photo);
  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={person.name} photo={images.photo} thumb={images.thumb} size="lg" />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title font-bold break-words text-fg">{person.name}</h1>
          <p className="text-body text-fg-muted">{t("companyPeople.supervisors.one")}</p>
          <div className="flex flex-wrap gap-2">
            <OnOffBadge active={person.active} />
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-6">
        {company ? (
          <PersonManage
            kind="supervisor"
            person={{ id: person.id, name: person.name, email: person.email || person.mobile, active: person.active }}
            editHref={can.edit ? `${base}/${person.id}/edit?from=${encodeURIComponent(back)}` : null}
            listHref={back}
            can={can}
            papersExpired={false}
            policies={[]}
            currentPolicyId=""
          />
        ) : null}
        <PersonSections
          zone={safeZone(session.user.attendanceTimezone)}
          person={{ ...person, type: null, sites: person.sites.map((site) => site.name) }}
        />
      </div>
    </div>
  );
}
