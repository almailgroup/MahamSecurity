import { panelMetadata } from "@/components/panel/panel-metadata";
import { StaffFormScreen } from "@/components/people/staff-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyStaff");

/** Edit a staff account (your own keeps its role). */
export default async function EditStaffPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const { id } = await params;
  return <StaffFormScreen id={id} searchParams={searchParams} />;
}
