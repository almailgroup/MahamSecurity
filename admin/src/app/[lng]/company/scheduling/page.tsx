import { panelMetadata } from "@/components/panel/panel-metadata";
import { SchedulingPage } from "@/components/time/scheduling-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyScheduling");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SchedulingPage id="companyScheduling" searchParams={searchParams} />;
}
