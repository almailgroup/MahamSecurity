import { panelMetadata } from "@/components/panel/panel-metadata";
import { StaffScreen } from "@/components/people/staff-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyStaff");

/** Staff accounts (inventory §6.3, the old "Member list"). */
export default function StaffPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <StaffScreen searchParams={searchParams} />;
}
