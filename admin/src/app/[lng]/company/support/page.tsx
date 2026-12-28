import { SupportPage } from "@/components/company-comms/support-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupport");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SupportPage id="companySupport" searchParams={searchParams} />;
}
