import { AreaLink } from "@/components/companies/area-link";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, type SearchParams } from "@/lib/companies/list";
import { readScheduleFilters, scheduleQuery } from "@/lib/time/filters";
import { readWorkforce, toSchedule, WORKFORCE_TYPE, type Schedule, type Workforce } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { cleanHtml } from "@/server/sanitize";
import { loadInstructionOptions, loadPeopleOptions, loadShifts, loadSiteOptions } from "@/server/time/load";
import { timePage, type TimePage } from "@/server/time/page";

import { ChangePeriodForm } from "./change-period";
import { listOf, LoadFailed } from "./page-parts";
import { ScheduleForm } from "./schedule-form";
import { SchedulingView } from "./scheduling";

const mapSchedule = (page: TimePage) => (value: unknown): Schedule => {
  const row = toSchedule(value, page.zone, page.today);
  return { ...row, instructions: row.instructions.map((entry) => ({ ...entry, description: cleanHtml(entry.description) })) };
};

/** GET /scheduling/scheduling-list (Company) or /scheduling/assigned-schedules (Site management: its own site). */
export async function SchedulingPage({ id, searchParams }: { id: "companyScheduling" | "siteScheduling"; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readScheduleFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>(company ? "/scheduling/scheduling-list" : "/scheduling/assigned-schedules", { query: scheduleQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.scheduling")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, mapSchedule(page));
  return (
    <SchedulingView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      base={page.base}
      site={company ? undefined : page.session.user.name}
      can={{ add: page.can("scheduleAdd"), edit: page.can("scheduleEdit"), remove: page.can("scheduleDelete") }}
    />
  );
}

async function pickers() {
  const [employee, supervisor, sites, shifts, instructions] = await Promise.all([
    loadPeopleOptions("employee"),
    loadPeopleOptions("supervisor"),
    loadSiteOptions(),
    loadShifts(),
    loadInstructionOptions(),
  ]);
  return { people: { employee, supervisor }, sites, shifts, instructions: instructions?.map(({ id, title, siteId }) => ({ id, title, siteId })) ?? null };
}

function FormHeader({ title, description, back, backLabel }: { title: string; description: string; back: string; backLabel: string }) {
  return (
    <PageHeader
      title={title}
      description={description}
      action={
        <AreaLink href={back} icon="back" variant="secondary" size="md">
          {backLabel}
        </AreaLink>
      }
    />
  );
}

export async function ScheduleNewPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await timePage("companyScheduleNew");
  if (!page.allowed) return <PanelNoAccess panel="company" missing={page.missing} />;
  const { t } = await getI18n();
  const query = await searchParams;
  const back = page.base.replace(/\/new$/, "");
  const data = await pickers();
  return (
    <div className="flex flex-col gap-6">
      <FormHeader title={t("time.scheduling.addTitle")} description={t("time.scheduling.addIntro")} back={back} backLabel={t("time.scheduling.back")} />
      <ScheduleForm schedule={null} {...data} today={page.today} back={back} workforce={readWorkforce(firstParam(query.workforce))} />
    </div>
  );
}

/** There is no "get one schedule" endpoint: the person's schedules are read and the one with this id is used. */
async function findSchedule(page: TimePage, id: string, person: string, workforce: Workforce): Promise<Schedule | null | "failed"> {
  for (let index = 1; index <= 10; index += 1) {
    const result = await pageApi<unknown>("/scheduling/scheduling-list", {
      query: { page: index, limit: 50, assigneeId: person, assigneeUserType: WORKFORCE_TYPE[workforce] },
    });
    if (!result.ok) return "failed";
    const rows = Array.isArray(result.data) ? result.data : [];
    const found = rows.map(mapSchedule(page)).find((row) => row.id === id);
    if (found) return found;
    if (rows.length < 50) return null;
  }
  return null;
}

export async function ScheduleEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await timePage("companyScheduling");
  const { t } = await getI18n();
  const back = page.base;
  if (!page.allowed || !page.can("scheduleEdit")) {
    return <PanelNoAccess panel="company" missing={page.allowed ? ["scheduling_update"] : page.missing} />;
  }
  const { id } = await params;
  const query = await searchParams;
  const person = firstParam(query.person);
  const workforce = readWorkforce(firstParam(query.workforce));
  const found = isObjectId(id) && isObjectId(person) ? await findSchedule(page, id, person, workforce) : null;
  if (found === "failed") return <LoadFailed title={t("time.scheduling.editTitle")} message={t("time.common.loadFailed")} />;
  if (!found || found.state === "cancelled" || found.state === "ended") {
    return (
      <div className="flex flex-col gap-6">
        <FormHeader title={t("time.scheduling.editTitle")} description={t("time.scheduling.notEditable")} back={back} backLabel={t("time.scheduling.back")} />
      </div>
    );
  }
  const data = await pickers();
  return (
    <div className="flex flex-col gap-6">
      <FormHeader
        title={t("time.scheduling.editTitle")}
        description={t("time.scheduling.editIntro", { name: found.person.name })}
        back={back}
        backLabel={t("time.scheduling.back")}
      />
      <ScheduleForm schedule={found} {...data} today={page.today} back={back} workforce={found.workforce} />
    </div>
  );
}

export async function ChangePeriodPage() {
  const page = await timePage("companyChangePeriod");
  if (!page.allowed) return <PanelNoAccess panel="company" missing={page.missing} />;
  const { t } = await getI18n();
  const back = page.base.replace(/\/change-period$/, "");
  const data = await pickers();
  return (
    <div className="flex flex-col gap-6">
      <FormHeader title={t("time.changePeriod.title")} description={t("time.changePeriod.intro")} back={back} backLabel={t("time.scheduling.back")} />
      <ChangePeriodForm people={data.people} sites={data.sites} shifts={data.shifts} today={page.today} back={back} />
    </div>
  );
}
