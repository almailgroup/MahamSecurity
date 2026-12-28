import { IncidentDetailPage } from "@/components/ops/incident-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyIncidents");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <IncidentDetailPage id="companyIncidents" params={params} searchParams={searchParams} />;
}
