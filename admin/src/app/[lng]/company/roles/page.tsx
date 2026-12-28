import { panelMetadata } from "@/components/panel/panel-metadata";
import { RolesScreen } from "@/components/people/role-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyRoles");

/** The company's roles (inventory §6.1, §6.2). */
export default function RolesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <RolesScreen searchParams={searchParams} />;
}
