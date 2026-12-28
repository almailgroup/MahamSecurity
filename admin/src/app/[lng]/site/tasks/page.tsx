import { TasksPage } from "@/components/ops/task-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteTasks");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TasksPage id="siteTasks" searchParams={searchParams} />;
}
