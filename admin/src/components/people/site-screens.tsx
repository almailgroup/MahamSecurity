import { Building2 } from "lucide-react";

import { RetryError } from "@/components/companies/retry-error";
import { DetailList } from "@/components/companies/detail-list";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { safeZone } from "@/lib/companies/dates";
import { firstParam, isObjectId, pageCount, readListState, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { toSiteDetails } from "@/lib/companies/model";
import { splitMobile } from "@/lib/phone";
import { toCountryChoices, toNamedChoices, type Choice } from "@/lib/people/person-details";
import { qrPicture } from "@/lib/people/qr";
import { kmToMetres, qrStateOf, radiusParts, siteEditIds } from "@/lib/people/sites";
import { pageApi } from "@/server/api/client";
import { requirePanelPage, requirePanelRule } from "@/server/panel";
import { loadSiteList, loadSiteRaw } from "@/server/people";

import { OnOffBadge, PeopleLink } from "./parts";
import { SiteForm } from "./site-form";
import { SiteManage } from "./site-manage";
import { SiteMap } from "./site-map";
import { SiteList } from "./site-list";
import { SiteQr } from "./site-qr";

const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});

/** Sites (inventory §5.1): the company's site management accounts. */
export async function SitesScreen({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companySites");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer } = access;
  const { t, locale } = await getI18n();
  const filters = readListState(await searchParams);
  const list = await loadSiteList(filters);
  const base = localizePath(locale, "/company/sites");
  const addHref = canPanelAccess(viewer, peopleAccess.siteAdd) ? `${base}/new` : null;
  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.sites")}
        description={t("companyPeople.sites.intro")}
        note={list.ok ? t("companyPeople.sites.count", { count: list.meta.total }) : undefined}
        action={
          addHref ? (
            <PeopleLink href={addHref} icon="add">
              {t("companyPeople.sites.add")}
            </PeopleLink>
          ) : null
        }
      />
      {list.ok ? (
        <SiteList
          rows={list.rows}
          meta={list.meta}
          filters={filters}
          openBase={canPanelAccess(viewer, peopleAccess.siteView) ? base : null}
          editBase={canPanelAccess(viewer, peopleAccess.siteEdit) ? base : null}
          addHref={addHref}
          totalPages={pageCount(list.meta.total, list.meta.limit)}
        />
      ) : (
        <RetryError>{errorText(list.error, t)}</RetryError>
      )}
    </div>
  );
}

/** One site (inventory §5.2): details, place on the map and its QR code. */
export async function SiteDetailsScreen({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const access = await requirePanelRule("company", peopleAccess.siteView);
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const { id } = await params;
  const { t, locale, formatNumber } = await getI18n();
  const base = localizePath(locale, "/company/sites");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.sites.back")}
    </PeopleLink>
  );
  const loaded = isObjectId(id) ? await loadSiteRaw(id) : ({ ok: true, value: null } as const);
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const raw = record(loaded.value);
  const site = typeof raw._id === "string" ? toSiteDetails(raw) : null;
  if (!site) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={Building2}>{t("companyPeople.sites.notFound")}</EmptyState>
      </div>
    );
  }
  const zone = safeZone(session.user.attendanceTimezone);
  const canQr = canPanelAccess(viewer, peopleAccess.siteQr);
  const qr = qrStateOf(raw);
  const radius = radiusParts(site.radius);
  const editHref = canPanelAccess(viewer, peopleAccess.siteEdit) ? `${base}/${site.id}/edit?from=${encodeURIComponent(back)}` : null;

  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-2">
        <h1 className="text-title font-bold break-words text-fg">{site.name}</h1>
        <p className="text-body text-fg-muted">{t("companyPeople.sites.one")}</p>
        <div className="flex flex-wrap gap-2">
          <OnOffBadge active={site.active} />
        </div>
      </header>
      <div className="flex flex-col gap-6">
        <SiteManage
          site={{ id: site.id, name: site.name, email: site.email, active: site.active }}
          editHref={editHref}
          listHref={back}
          can={{
            toggle: canPanelAccess(viewer, peopleAccess.siteEdit),
            password: canPanelAccess(viewer, peopleAccess.sitePassword),
            delete: canPanelAccess(viewer, peopleAccess.siteDelete),
          }}
        />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Section title={t("companyPeople.sites.accountSection")}>
            <DetailList
              empty={t("companies.notSet")}
              items={[
                { label: t("companyPeople.sites.name"), value: site.name },
                { label: t("companyPeople.form.email"), value: site.email, ltr: true },
                { label: t("companyPeople.form.mobile"), value: site.mobile, ltr: true },
              ]}
            />
          </Section>
          <Section title={t("companyPeople.sites.placeSection")}>
            <DetailList
              empty={t("companies.notSet")}
              items={[
                { label: t("companies.employee.address"), value: site.address },
                { label: t("companies.employee.country"), value: site.country },
                { label: t("companies.employee.state"), value: site.state },
                { label: t("companies.employee.city"), value: site.city },
                {
                  label: t("companyPeople.sites.radius"),
                  value: radius
                    ? radius.unit === "m"
                      ? t("companyPeople.sites.metres", { value: formatNumber(radius.value) })
                      : t("companyPeople.sites.kilometres", { value: formatNumber(radius.value) })
                    : "",
                },
                {
                  label: t("companyPeople.sites.point"),
                  value: site.point ? `${site.point[0]}, ${site.point[1]}` : "",
                  ltr: true,
                },
              ]}
            />
          </Section>
        </div>
        {site.point ? (
          <Section title={t("companyPeople.sites.mapTitle")}>
            <SiteMap point={site.point} radiusMetres={kmToMetres(site.radius)} />
          </Section>
        ) : null}
        {canQr ? (
          <Section title={t("companyPeople.qr.title")}>
            <SiteQr
              siteId={site.id}
              siteName={site.name}
              picture={typeof raw.qrKey === "string" ? qrPicture(raw.qrKey) : null}
              generatedAt={qr.generatedAt}
              canRegenerate={canPanelAccess(viewer, peopleAccess.siteQr)}
              own={false}
              zone={zone}
            />
          </Section>
        ) : null}
      </div>
    </div>
  );
}

async function namedList(path: string, query: Record<string, string | number>): Promise<Choice[] | null> {
  const result = await pageApi<unknown>(path, { query });
  return result.ok ? toNamedChoices(result.data) : null;
}

/** Add or edit a site (inventory §5.1 add and edit). */
export async function SiteFormScreen({ id, searchParams }: { id?: string; searchParams: Promise<SearchParams> }) {
  const adding = id === undefined;
  const access = await requirePanelRule("company", adding ? peopleAccess.siteAdd : peopleAccess.siteEdit);
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/company/sites");
  const back = safeReturnPath(firstParam((await searchParams).from), adding ? base : `${base}/${id}`);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.sites.back")}
    </PeopleLink>
  );
  const header = (
    <PageHeader
      title={adding ? t("companyPeople.sites.addTitle") : t("companyPeople.sites.editTitle")}
      description={adding ? t("companyPeople.sites.addIntro") : t("companyPeople.form.editIntro")}
    />
  );
  const [countries, loaded] = await Promise.all([
    pageApi<unknown>("/countries/list-countries", { query: { isAll: 3 } }),
    adding ? Promise.resolve({ ok: true as const, value: null }) : isObjectId(id) ? loadSiteRaw(id, true) : Promise.resolve({ ok: true as const, value: null }),
  ]);
  if (!countries.ok || !loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        {header}
        <RetryError>{!loaded.ok ? errorText(loaded.error, t) : t("companyPeople.form.choicesFailed")}</RetryError>
      </div>
    );
  }
  const raw = record(loaded.value);
  const details = typeof raw._id === "string" ? toSiteDetails(raw) : null;
  if (!adding && !details) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={Building2}>{t("companyPeople.sites.notFound")}</EmptyState>
      </div>
    );
  }
  const ids = details ? siteEditIds(raw) : { countryId: "", stateId: "", cityId: "" };
  const [states, cities] = await Promise.all([
    isObjectId(ids.countryId) ? namedList("/countries/list-states", { country_id: ids.countryId }) : Promise.resolve([]),
    isObjectId(ids.stateId) ? namedList("/countries/list-cities", { state_id: ids.stateId }) : Promise.resolve([]),
  ]);
  const phone = splitMobile(details?.mobile ?? "");
  const metres = kmToMetres(details?.radius ?? null);
  const address = record(raw.address);

  return (
    <div className="flex flex-col">
      {backLink}
      {header}
      <SiteForm
        site={
          details
            ? {
                id: details.id,
                name: details.name,
                email: details.email,
                dial: phone.dial,
                digits: phone.digits,
                address: typeof address.fullAddress === "string" ? address.fullAddress : details.address,
                latitude: details.point ? String(details.point[0]) : "",
                longitude: details.point ? String(details.point[1]) : "",
                radiusMetres: metres === null ? "" : String(metres),
              }
            : undefined
        }
        countries={toCountryChoices(countries.data).countries}
        place={{ ...ids, states: states ?? [], cities: cities ?? [] }}
        backHref={back}
      />
    </div>
  );
}

/** Site panel: the signed-in site's own QR code (Settings, "QR code"). */
export async function OwnQrScreen() {
  const access = await requirePanelPage("siteQr");
  const { session } = access;
  const { t } = await getI18n();
  const result = await pageApi<unknown>("/site/get-site", { query: { siteId: session.user.id } });
  const raw = result.ok ? record(result.data) : {};
  const qr = qrStateOf(raw);
  return (
    <div className="flex flex-col">
      <PageHeader title={t("companyPeople.pages.qr")} description={t("companyPeople.qr.ownIntro")} />
      {!result.ok ? (
        <RetryError>{errorText(result.error, t)}</RetryError>
      ) : (
        <Section title={t("companyPeople.qr.title")}>
          <SiteQr
            siteId={session.user.id}
            siteName={typeof raw.name === "string" ? raw.name : session.user.name}
            picture={typeof raw.qrKey === "string" ? qrPicture(raw.qrKey) : null}
            generatedAt={qr.generatedAt}
            canRegenerate
            own
            zone={safeZone(session.user.attendanceTimezone)}
          />
        </Section>
      )}
    </div>
  );
}
