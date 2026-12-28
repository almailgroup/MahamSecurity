import { SosDetailPage } from "@/components/company-comms/sos-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySos");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <SosDetailPage id="companySos" params={params} searchParams={searchParams} />;
}
