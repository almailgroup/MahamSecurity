import { panelMetadata } from "@/components/panel/panel-metadata";
import { SiteFormScreen } from "@/components/people/site-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySiteNew");

/** Add a site (inventory §5.1). */
export default function NewSitePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SiteFormScreen searchParams={searchParams} />;
}
