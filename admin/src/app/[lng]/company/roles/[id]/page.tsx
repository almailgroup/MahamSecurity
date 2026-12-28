import { panelMetadata } from "@/components/panel/panel-metadata";
import { RoleDetailsScreen } from "@/components/people/role-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyRoles");

/** One role: edit what it allows, turn it on or off, delete it. */
export default function RolePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <RoleDetailsScreen params={params} searchParams={searchParams} />;
}
