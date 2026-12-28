import { TaskDetailPage } from "@/components/ops/task-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyTasks");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <TaskDetailPage id="companyTasks" params={params} searchParams={searchParams} />;
}
