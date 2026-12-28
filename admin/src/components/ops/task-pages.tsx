import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { canDeleteTask, canEditTask, canTurnOff, dayQuery, readDayFilters, readTaskFilters, taskQuery, toTask, toTaskDay } from "@/lib/ops/tasks";
import { pageApi } from "@/server/api/client";
import { loadGuardOptions, loadSupervisorOptions } from "@/server/ops/load";
import { opsPage } from "@/server/ops/page";
import { findTask, readForPage } from "@/server/ops/tasks";
import { loadSiteOptions } from "@/server/time/load";

import { detailFrame, listOf, LoadFailed } from "./page-parts";
import { TaskDetails, TaskForm, TasksView } from "./tasks";

type ListId = "companyTasks" | "siteTasks";
type NewId = "companyTaskNew" | "siteTaskNew";

/** GET /task/get-task: tasks of employees or site supervisors (Site: its own site). */
export async function TasksPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readTaskFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/task/get-task", { query: taskQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.tasks")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toTask(row, page.imageBase, page.zone));
  return (
    <TasksView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      sites={sites}
      site={company ? undefined : page.session.user.name}
      can={{ add: page.can("taskAdd"), export: page.can("taskExport"), days: page.can("taskDays") }}
    />
  );
}

/** One task: its facts, the actions its creator may take, and its days (GET /task/get-task-details). */
export async function TaskDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: taskId } = await params;
  const query = await searchParams;
  const frame = detailFrame(page, query, t("ops.tasks.detailTitle"), t("ops.tasks.back"));
  if (!isObjectId(taskId)) return frame.notFound(t("ops.tasks.notFound"));
  const found = await findTask(readForPage, taskId, page.zone);
  if (!found.task) {
    if (found.failed) return <LoadFailed title={t("ops.tasks.detailTitle")} message={t("ops.tasks.loadFailed")} action={frame.link} />;
    return frame.notFound(t("ops.tasks.notFound"));
  }
  const task = found.task;
  const filters = readDayFilters(query);
  const days = page.can("taskDays") ? await pageApi<unknown>("/task/get-task-details", { query: dayQuery(taskId, filters) }) : null;
  const list = days?.ok ? listOf(days.data, days.meta, filters, (row) => toTaskDay(row, page.imageBase, page.zone)) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={task.title} description={task.assignee?.name} action={frame.link} />
      <TaskDetails
        task={task}
        days={list?.rows ?? null}
        daysFailed={days ? (days.ok ? null : errorText(days.error, t)) : null}
        total={list?.total ?? 0}
        totalPages={list?.totalPages ?? 1}
        filters={filters}
        base={page.base}
        back={frame.back}
        zone={page.zone}
        me={page.me}
        can={{
          edit: page.can("taskEdit") && canEditTask(task, page.me, page.today),
          remove: page.can("taskDelete") && canDeleteTask(task, page.me),
          turnOff: page.can("taskTurnOff") && canTurnOff(task, page.me),
          days: page.can("taskDays"),
          decide: page.can("taskDecide"),
          deleteDay: page.can("taskDayDelete") && page.panel === "company",
          export: page.can("taskExport"),
        }}
      />
    </div>
  );
}

/** Add a task (Who, What, When) or change one the person created. */
export async function TaskFormPage({ id, params, searchParams }: { id: NewId | ListId; params?: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const query = await searchParams;
  const listBase = page.base.replace(/\/new$/, "");
  const frame = detailFrame({ ...page, base: listBase }, query, t("ops.pages.taskNew"), t("ops.tasks.back"));
  const taskId = params ? (await params).id : "";
  if (taskId) {
    if (!isObjectId(taskId) || !page.can("taskEdit")) return frame.notFound(t("ops.tasks.notFound"));
    const found = await findTask(readForPage, taskId, page.zone);
    if (!found.task) return frame.notFound(t("ops.tasks.notFound"));
    if (!canEditTask(found.task, page.me, page.today)) return frame.notFound(t("ops.tasks.cannotEdit"));
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("ops.tasks.editTitle", { name: found.task.title })} action={frame.link} />
        <TaskForm task={found.task} employees={null} supervisors={null} today={page.today} back={frame.back} detailBase={listBase} />
      </div>
    );
  }
  if (!page.can("taskAdd")) return <PanelNoAccess panel={page.panel} missing={["task_main_add"]} />;
  const [employees, supervisors] = await Promise.all([loadGuardOptions({ permission: true, activeSchedule: true }), loadSupervisorOptions()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.taskNew")} description={t("ops.tasks.formIntro")} action={frame.link} />
      <TaskForm task={null} employees={employees} supervisors={supervisors} today={page.today} back={frame.back} detailBase={listBase} />
    </div>
  );
}
