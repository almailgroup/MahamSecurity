import { panelMetadata } from "@/components/panel/panel-metadata";
import { SupervisorDetailsScreen } from "@/components/people/supervisor-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupervisors");

/** One site supervisor (inventory §5.5). */
export default function SupervisorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <SupervisorDetailsScreen panel="company" params={params} searchParams={searchParams} />;
}
