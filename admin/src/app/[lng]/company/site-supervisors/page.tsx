import { panelMetadata } from "@/components/panel/panel-metadata";
import { SupervisorsScreen } from "@/components/people/supervisor-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupervisors");

/** Site supervisors (inventory §5.4). */
export default function SupervisorsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SupervisorsScreen panel="company" searchParams={searchParams} />;
}
