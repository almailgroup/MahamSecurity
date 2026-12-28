import { TaskFormPage } from "@/components/ops/task-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteTaskNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TaskFormPage id="siteTaskNew" searchParams={searchParams} />;
}
