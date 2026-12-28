import { panelMetadata } from "@/components/panel/panel-metadata";
import { TaskPenaltiesPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyTaskPenalties");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TaskPenaltiesPage searchParams={searchParams} />;
}
