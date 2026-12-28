import { panelMetadata } from "@/components/panel/panel-metadata";
import { SiteDetailsScreen } from "@/components/people/site-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySites");

/** One site with its map point and QR code (inventory §5.2, §5.3). */
export default function SitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <SiteDetailsScreen params={params} searchParams={searchParams} />;
}
