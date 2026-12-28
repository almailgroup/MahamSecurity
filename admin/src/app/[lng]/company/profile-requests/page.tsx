import { panelMetadata } from "@/components/panel/panel-metadata";
import { ProfileRequestsPage } from "@/components/setup/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyProfileRequests");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ProfileRequestsPage searchParams={searchParams} />;
}
