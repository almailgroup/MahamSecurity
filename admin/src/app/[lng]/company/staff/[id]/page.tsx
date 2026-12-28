import { panelMetadata } from "@/components/panel/panel-metadata";
import { StaffDetailsScreen } from "@/components/people/staff-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyStaff");

/** One staff account. */
export default function StaffMemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <StaffDetailsScreen params={params} searchParams={searchParams} />;
}
