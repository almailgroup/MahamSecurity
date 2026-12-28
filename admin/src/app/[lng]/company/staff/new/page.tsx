import { panelMetadata } from "@/components/panel/panel-metadata";
import { StaffFormScreen } from "@/components/people/staff-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyStaffNew");

/** Add a staff account. */
export default function NewStaffPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <StaffFormScreen searchParams={searchParams} />;
}
