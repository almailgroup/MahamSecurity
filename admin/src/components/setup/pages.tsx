import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { TabLinks } from "@/components/comms/tab-links";
import { listOf, LoadFailed } from "@/components/time/page-parts";
import { PageHeader } from "@/components/ui/page-header";
import { canPanelAccess, companyAccess } from "@/config/company-panel";
import { SETTINGS_TABS, setupPages, type SettingsTab } from "@/config/company-setup";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, type SearchParams } from "@/lib/companies/list";
import { toNamedChoices } from "@/lib/people/person-details";
import { toCommonSettings } from "@/lib/setup/common";
import { timeZoneList, toCompanyProfile } from "@/lib/setup/company-profile";
import {
  graceListQuery,
  readGraceFilters,
  toAssignments,
  toBaseline,
  toGraceGroup,
  toGracePerson,
  toGracePreview,
  toGraceRules,
  toGraceSite,
  toGroupDetails,
  type GraceRule,
} from "@/lib/setup/grace";
import { readYear, toHolidays } from "@/lib/setup/holidays";
import { deleteQuery, profileQuery, readDeleteFilters, readProfileFilters, requestersFor, toDeleteRequest, toProfileRequest } from "@/lib/setup/requests";
import { toSelfieSettings } from "@/lib/setup/selfie";
import { WORKFORCE_TYPE, type Option } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { setupPage, type SetupPage } from "@/server/setup/page";
import { loadPeopleOptions, loadSiteOptions } from "@/server/time/load";

import { CommonSettingsView } from "./common-settings";
import { CompanyProfileView } from "./company-profile";
import { GraceGroupView, GraceView } from "./grace";
import { HolidaysView } from "./holidays";
import { DeleteRequestsView, ProfileRequestsView } from "./requests";
import { SelfieSettingsView } from "./selfie";

type Props = { searchParams: Promise<SearchParams> };

const noAccess = (page: SetupPage) => <PanelNoAccess panel={page.panel} missing={page.missing} />;

/* Requests ------------------------------------------------------------------------------------- */

/** GET /profile-update-requests (the company sees requests its sites approved or sent on). */
export async function ProfileRequestsPage({ searchParams }: Props) {
  const page = await setupPage("companyProfileRequests");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const filters = readProfileFilters(await searchParams);
  const [result, sites] = await Promise.all([pageApi<unknown>("/profile-update-requests", { query: profileQuery(filters) }), loadSiteOptions()]);
  if (!result.ok) return <LoadFailed title={t("setup.pages.profileRequests")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toProfileRequest(row, page.imageBase));
  return <ProfileRequestsView rows={rows} total={total} totalPages={totalPages} filters={filters} sites={sites} zone={page.zone} canDecide={page.can("profileDecide")} />;
}

/** GET /user/account-delete-request-list, one kind of requester at a time. */
export async function DeleteRequestsPage({ searchParams }: Props) {
  const page = await setupPage("companyDeleteRequests");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const owner = page.viewer.userType === 3;
  const filters = readDeleteFilters(await searchParams, owner);
  const [result, sites] = await Promise.all([pageApi<unknown>("/user/account-delete-request-list", { query: deleteQuery(filters) }), loadSiteOptions()]);
  if (!result.ok) return <LoadFailed title={t("setup.pages.deleteRequests")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toDeleteRequest);
  return (
    <DeleteRequestsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      requesters={requestersFor(owner)}
      sites={sites}
      zone={page.zone}
      canDecide={page.can("deleteDecide")}
      viewer={{ id: page.session.user.id, userType: page.viewer.userType }}
    />
  );
}

/* Settings ------------------------------------------------------------------------------------- */

/** The page title and the tabs the viewer may open (one each, in order). */
async function SettingsFrame({ page, current, children }: { page: SetupPage; current: SettingsTab; children: ReactNode }) {
  const { t } = await getI18n();
  const tabs = SETTINGS_TABS.filter((tab) => page.can(tab.key)).map((tab) => ({
    id: tab.id,
    label: t(`setup.settings.tabs.${tab.id}`),
    href: localizePath(page.lang, setupPages[tab.page].path),
  }));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("setup.pages.settings")} description={t("setup.settings.intro")} className="mb-0 md:mb-0" />
      <TabLinks tabs={tabs} current={current} label={t("setup.settings.tabsLabel")} />
      {children}
    </div>
  );
}

async function settingsFailed(page: SetupPage, current: SettingsTab, message: string) {
  return (
    <SettingsFrame page={page} current={current}>
      <LoadFailed title={(await getI18n()).t(`setup.settings.tabs.${current}`)} message={message} />
    </SettingsFrame>
  );
}

/** The company profile; a staff member without it lands on the first tab they may see. */
export async function CompanySettingsPage() {
  const page = await setupPage("companySettings");
  if (!page.allowed) return noAccess(page);
  if (!page.can("companyProfile")) {
    const first = SETTINGS_TABS.find((tab) => page.can(tab.key));
    if (first) redirect(localizePath(page.lang, setupPages[first.page].path));
    return noAccess(page);
  }
  const { t } = await getI18n();
  const [settings, countries] = await Promise.all([
    pageApi<unknown>("/company/get-company-settings"),
    // The old form's list (isAll=1).
    pageApi<unknown>("/countries/list-countries", { query: { isAll: 1 } }),
  ]);
  if (!settings.ok) return settingsFailed(page, "profile", errorText(settings.error, t));
  const profile = toCompanyProfile(settings.data);
  const [states, cities] = await Promise.all([
    profile.countryId ? pageApi<unknown>("/countries/list-states", { query: { country_id: profile.countryId } }) : null,
    profile.stateId ? pageApi<unknown>("/countries/list-cities", { query: { state_id: profile.stateId } }) : null,
  ]);
  const owner = page.viewer.userType === 3;
  return (
    <SettingsFrame page={page} current="profile">
      <CompanyProfileView
        profile={profile}
        countries={countries.ok ? toNamedChoices(countries.data) : []}
        states={states?.ok ? toNamedChoices(states.data) : []}
        cities={cities?.ok ? toNamedChoices(cities.data) : []}
        placesFailed={!countries.ok}
        zones={timeZoneList()}
        imageBase={page.imageBase}
        canEdit={page.can("companyProfileEdit")}
        contact={
          owner
            ? {
                email: page.session.user.email,
                mobile: page.session.user.mobile,
                canChange: canPanelAccess(page.viewer, companyAccess.profileEdit),
                emailHref: localizePath(page.lang, "/company/account/email"),
                mobileHref: localizePath(page.lang, "/company/account/mobile"),
              }
            : null
        }
      />
    </SettingsFrame>
  );
}

/** GET /setting/get-setting (the first row). */
export async function CommonSettingsPage() {
  const page = await setupPage("companySettingsCommon");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const result = await pageApi<unknown>("/setting/get-setting");
  if (!result.ok) return settingsFailed(page, "common", errorText(result.error, t));
  return (
    <SettingsFrame page={page} current="common">
      <CommonSettingsView settings={toCommonSettings(result.data)} canEdit={page.can("commonEdit")} />
    </SettingsFrame>
  );
}

/** GET /setting/selfie-reminder: the company's settings, the sites with their own, and the active sites. */
export async function SelfieSettingsPage() {
  const page = await setupPage("companySettingsSelfie");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const result = await pageApi<unknown>("/setting/selfie-reminder");
  if (!result.ok) return settingsFailed(page, "selfie", errorText(result.error, t));
  return (
    <SettingsFrame page={page} current="selfie">
      <SelfieSettingsView settings={toSelfieSettings(result.data)} canEdit={page.can("selfieEdit")} />
    </SettingsFrame>
  );
}

/** GET /holiday-setting/get-holiday-setting for one year, in the company's time zone. */
export async function HolidaysPage({ searchParams }: Props) {
  const page = await setupPage("companySettingsHolidays");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const thisYear = Number(page.today.slice(0, 4));
  const year = readYear(await searchParams, thisYear);
  // A year has fewer than 500 holidays; the server needs a number for `limit`.
  const result = await pageApi<unknown>("/holiday-setting/get-holiday-setting", { query: { page: 1, limit: 500, startDate: `${year}-01-01`, endDate: `${year}-12-31` } });
  if (!result.ok) return settingsFailed(page, "holidays", errorText(result.error, t));
  return (
    <SettingsFrame page={page} current="holidays">
      <HolidaysView holidays={toHolidays(result.data, page.zone)} year={year} thisYear={thisYear} today={page.today} zone={page.zone} canEdit={page.can("holidayEdit")} />
    </SettingsFrame>
  );
}

/* Attendance grace ----------------------------------------------------------------------------- */

const csv = (ids: string[]) => ids.filter(Boolean).join(",");

/** The rules of the rows shown (GET /grace-config with the ids), by target id. */
async function rulesFor(kind: "site" | "person", ids: string[], assigneeUserType: number): Promise<Map<string, GraceRule> | null> {
  if (ids.length === 0) return new Map();
  const result = await pageApi<unknown>("/grace-config", {
    query: { [kind === "site" ? "siteManagmentIds" : "guardIds"]: csv(ids), limit: 100, assigneeUserType },
  });
  if (!result.ok) return null;
  const scope = kind === "site" ? "SITE" : "GUARD";
  return new Map(toGraceRules(result.data).filter((rule) => rule.scope === scope).map((rule) => [rule.targetId, rule]));
}

/**
 * One page for the five views of the old page (company default, sites, groups, people, check one
 * person), for employees or site supervisors. The view, the search and the paging are in the address.
 */
export async function GracePage({ searchParams }: Props) {
  const page = await setupPage("companySettingsGrace");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const filters = readGraceFilters(await searchParams);
  const assigneeUserType = WORKFORCE_TYPE[filters.workforce];
  const baseline = await pageApi<unknown>("/grace-config/baseline", { query: { assigneeUserType } });
  if (!baseline.ok) return settingsFailed(page, "grace", errorText(baseline.error, t));
  const common = { filters, baseline: toBaseline(baseline.data), canEdit: page.can("graceEdit"), base: page.base };
  const frame = (view: ReactNode) => (
    <SettingsFrame page={page} current="grace">
      {view}
    </SettingsFrame>
  );

  if (filters.view === "sites" || filters.view === "people") {
    const path = filters.view === "sites" ? "/site/site-list" : filters.workforce === "supervisor" ? "/site-supervisor/list" : "/gaurd/guard-list";
    const list = await pageApi<unknown>(path, { query: graceListQuery(filters) });
    if (!list.ok) return settingsFailed(page, "grace", errorText(list.error, t));
    if (filters.view === "sites") {
      const { rows, total, totalPages } = listOf(list.data, list.meta, filters, toGraceSite);
      const rules = await rulesFor("site", rows.map((row) => row.id), assigneeUserType);
      return frame(<GraceView {...common} list={{ kind: "sites", rows, rules: rules ? Object.fromEntries(rules) : null, total, totalPages }} />);
    }
    const { rows, total, totalPages } = listOf(list.data, list.meta, filters, toGracePerson);
    const rules = await rulesFor("person", rows.map((row) => row.id), assigneeUserType);
    return frame(<GraceView {...common} list={{ kind: "people", rows, rules: rules ? Object.fromEntries(rules) : null, total, totalPages }} />);
  }

  if (filters.view === "groups") {
    const list = await pageApi<unknown>("/guard-groups", { query: graceListQuery(filters) });
    if (!list.ok) return settingsFailed(page, "grace", errorText(list.error, t));
    const { rows, total, totalPages } = listOf(list.data, list.meta, filters, toGraceGroup);
    return frame(<GraceView {...common} list={{ kind: "groups", rows, total, totalPages }} />);
  }

  if (filters.view === "check") {
    const [people, preview] = await Promise.all([
      loadPeopleOptions(filters.workforce),
      filters.person ? pageApi<unknown>(`/grace-config/resolve/${filters.person}`) : Promise.resolve(null),
    ]);
    return frame(
      <GraceView
        {...common}
        list={{
          kind: "check",
          people,
          preview: preview?.ok ? toGracePreview(preview.data) : null,
          failed: preview && !preview.ok ? errorText(preview.error, t) : "",
        }}
      />,
    );
  }

  return frame(<GraceView {...common} list={{ kind: "company" }} />);
}

/** GET /guard-groups/:id with its members, and who may be added (people of the same track, with their groups). */
export async function GraceGroupPage({ params, searchParams }: Props & { params: Promise<{ id: string }> }) {
  const page = await setupPage("companySettingsGrace");
  if (!page.allowed) return noAccess(page);
  const { t } = await getI18n();
  const { id } = await params;
  const query = await searchParams;
  const back = groupsHref(page, firstParam(query.workforce) === "supervisor" ? "supervisor" : "employee");
  const group = isObjectId(id) ? await pageApi<unknown>(`/guard-groups/${id}`) : null;
  if (!group || (!group.ok && group.error.kind === "message")) {
    return frame404(page, back, t("setup.grace.groups.notFound"));
  }
  if (!group.ok) return settingsFailed(page, "grace", errorText(group.error, t));
  const details = toGroupDetails(group.data);
  if (!details.id) return frame404(page, back, t("setup.grace.groups.notFound"));
  const workforce = Number((group.data as Record<string, unknown> | null)?.assigneeUserType) === WORKFORCE_TYPE.supervisor ? "supervisor" : "employee";
  const canEdit = page.can("graceEdit");
  const [people, assignments] = canEdit
    ? await Promise.all([loadPeopleOptions(workforce), pageApi<unknown>("/guard-groups/assignments")])
    : [null, null];
  const groups = assignments?.ok ? toAssignments(assignments.data) : new Map<string, { groupId: string; groupName: string }>();
  const choices: (Option & { group: string })[] | null = people
    ? people.filter((person) => !details.memberIds.includes(person.value)).map((person) => ({ ...person, group: groups.get(person.value)?.groupName ?? "" }))
    : null;
  return (
    <SettingsFrame page={page} current="grace">
      <GraceGroupView group={details} workforce={workforce} back={groupsHref(page, workforce)} choices={choices} canEdit={canEdit} />
    </SettingsFrame>
  );
}

function groupsHref(page: SetupPage, workforce: "employee" | "supervisor") {
  return listHref(page.base, { view: "groups", workforce: workforce === "supervisor" ? "supervisor" : "" });
}

async function frame404(page: SetupPage, back: string, text: string) {
  return (
    <SettingsFrame page={page} current="grace">
      <GraceGroupView group={null} workforce="employee" back={back} choices={null} canEdit={false} missing={text} />
    </SettingsFrame>
  );
}
