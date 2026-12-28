import { SosPage } from "@/components/company-comms/sos-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteSos");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SosPage id="siteSos" searchParams={searchParams} />;
}
