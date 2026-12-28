import { panelMetadata } from "@/components/panel/panel-metadata";
import { SiteFormScreen } from "@/components/people/site-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySites");

/** Edit a site (inventory §5.1). */
export default async function EditSitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const { id } = await params;
  return <SiteFormScreen id={id} searchParams={searchParams} />;
}
