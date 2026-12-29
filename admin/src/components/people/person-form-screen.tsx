import { UserRound } from "lucide-react";

import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess } from "@/config/company-panel";
import { payAccess } from "@/config/company-pay";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { safeZone, ymdInZone } from "@/lib/companies/dates";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { toNamedChoices, toPersonEditValues, type Choice } from "@/lib/people/person-details";
import type { PersonKind } from "@/lib/people/person-form";
import { pageApi } from "@/server/api/client";
import { imageAddresses } from "@/server/companies";
import { requirePanelRule } from "@/server/panel";
import { loadEmployeeRaw, loadPersonChoices, loadSupervisorRaw } from "@/server/people";

import { PeopleLink } from "./parts";
import { PersonForm } from "./person-form";
import type { PlaceState } from "./place-fields";

async function namedList(path: string, query: Record<string, string>): Promise<Choice[]> {
  const result = await pageApi<unknown>(path, { query });
  return result.ok ? toNamedChoices(result.data) : [];
}

/** The stored country, state and city with the lists to choose from. */
async function placeOf(countryId: string, stateId: string, cityId: string): Promise<PlaceState> {
  const [states, cities] = await Promise.all([
    isObjectId(countryId) ? namedList("/countries/list-states", { country_id: countryId }) : Promise.resolve([]),
    isObjectId(stateId) ? namedList("/countries/list-cities", { state_id: stateId }) : Promise.resolve([]),
  ]);
  return { countryId, stateId, cityId, states, cities };
}

/** Add or edit an employee or a site supervisor (Company panel only). */
export async function PersonFormScreen({
  kind,
  id,
  searchParams,
}: {
  kind: PersonKind;
  /** Absent when adding. */
  id?: string;
  searchParams: Promise<SearchParams>;
}) {
  const adding = id === undefined;
  const rule =
    kind === "employee"
      ? adding
        ? peopleAccess.employeeAdd
        : peopleAccess.employeeEdit
      : adding
        ? peopleAccess.supervisorAdd
        : peopleAccess.supervisorEdit;
  const access = await requirePanelRule("company", rule);
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { t, locale } = await getI18n();
  const words = kind === "employee" ? "employee" : "supervisor";
  const base = localizePath(locale, kind === "employee" ? "/company/employees" : "/company/site-supervisors");
  const fallback = adding ? base : `${base}/${id}`;
  const back = safeReturnPath(firstParam((await searchParams).from), fallback);
  const zone = safeZone(access.session.user.attendanceTimezone);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t(`companyPeople.form.${words}.back`)}
    </PeopleLink>
  );
  const header = (
    <PageHeader
      title={adding ? t(`companyPeople.form.${words}.addTitle`) : t(`companyPeople.form.${words}.editTitle`)}
      description={adding ? t(`companyPeople.form.${words}.addIntro`) : t("companyPeople.form.editIntro")}
    />
  );

  const [choices, loaded] = await Promise.all([
    loadPersonChoices(kind),
    adding
      ? Promise.resolve({ ok: true as const, value: null })
      : !isObjectId(id)
        ? Promise.resolve({ ok: true as const, value: null })
        : kind === "employee"
          ? loadEmployeeRaw(id, true)
          : loadSupervisorRaw(id),
  ]);

  if (!loaded.ok || !choices.complete) {
    return (
      <div className="flex flex-col">
        {backLink}
        {header}
        <RetryError>{loaded.ok ? t("companyPeople.form.choicesFailed") : errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const person = adding ? undefined : toPersonEditValues(kind, loaded.value, zone);
  if (!adding && !person) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={UserRound}>{t(`companyPeople.form.${words}.notFound`)}</EmptyState>
      </div>
    );
  }

  // Before adding: the old Add button listed what the company must set up first.
  const viewer = access.viewer;
  const missing: { text: string; href: string; label: string; external?: boolean }[] = [];
  if (adding) {
    if (kind === "employee" && choices.types.length === 0) {
      missing.push(
        canPanelAccess(viewer, peopleAccess.employeeTypes)
          ? { text: t("companyPeople.form.missing.type"), href: localizePath(locale, "/company/employee-types"), label: t("companyPeople.menu.employeeTypes") }
          : { text: t("companyPeople.form.missing.type"), href: "", label: "" },
      );
    }
    if (kind === "supervisor" && choices.sites.filter((site) => site.active).length === 0) {
      missing.push(
        canPanelAccess(viewer, peopleAccess.sites)
          ? { text: t("companyPeople.form.missing.site"), href: localizePath(locale, "/company/sites"), label: t("companyPeople.menu.sites") }
          : { text: t("companyPeople.form.missing.site"), href: "", label: "" },
      );
    }
    if (choices.policies.length === 0) {
      missing.push(
        canPanelAccess(viewer, payAccess.leavePolicyAdd)
          ? {
              text: t(`companyPeople.form.missing.${words}Policy`),
              href: localizePath(locale, "/company/leave-policies/new"),
              label: t("companyPeople.form.missing.policyLink"),
            }
          : { text: t(`companyPeople.form.missing.${words}Policy`), href: "", label: "" },
      );
    }
  }
  if (missing.length > 0) {
    return (
      <div className="flex flex-col">
        {backLink}
        {header}
        <Notice>
          <span className="flex flex-col gap-4">
            <span>{t(`companyPeople.form.missing.${words}Intro`)}</span>
            {missing.map((entry) => (
              <span key={entry.text} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>{entry.text}</span>
                {entry.href ? (
                  <PeopleLink href={entry.href} variant="secondary" size="md" icon={entry.external ? "external" : undefined} newTab={entry.external}>
                    {entry.label}
                  </PeopleLink>
                ) : null}
              </span>
            ))}
          </span>
        </Notice>
      </div>
    );
  }

  const [permanent, present] = person
    ? await Promise.all([
        placeOf(person.countryId, person.stateId, person.cityId),
        placeOf(person.presentCountryId, person.presentStateId, person.presentCityId),
      ])
    : [
        { countryId: "", stateId: "", cityId: "", states: [], cities: [] },
        { countryId: "", stateId: "", cityId: "", states: [], cities: [] },
      ];
  const photo = person ? imageAddresses(person.photo) : null;
  const documentUrls = Object.fromEntries((person?.documents ?? []).map((file) => [file.id, imageAddresses(file.url).photo ?? ""]));

  return (
    <div className="flex flex-col">
      {backLink}
      {header}
      <PersonForm
        kind={kind}
        person={person ?? undefined}
        choices={{
          types: choices.types,
          sites: choices.sites,
          policies: choices.policies,
          countries: choices.countries,
          nationalities: choices.nationalities,
        }}
        places={{ permanent, present }}
        today={ymdInZone(new Date(), zone)}
        backHref={back}
        photoUrl={photo?.thumb ?? photo?.photo ?? null}
        documentUrls={documentUrls}
      />
    </div>
  );
}
