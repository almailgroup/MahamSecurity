import { panelMetadata } from "@/components/panel/panel-metadata";
import { SitesScreen } from "@/components/people/site-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySites");

/** Sites: the site management accounts (inventory §5.1). */
export default function SitesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SitesScreen searchParams={searchParams} />;
}
