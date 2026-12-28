import { panelMetadata } from "@/components/panel/panel-metadata";
import { ScheduleNewPage } from "@/components/time/scheduling-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyScheduleNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ScheduleNewPage searchParams={searchParams} />;
}
