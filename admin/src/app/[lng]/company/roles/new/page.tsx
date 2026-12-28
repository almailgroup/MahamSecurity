import { panelMetadata } from "@/components/panel/panel-metadata";
import { NewRoleScreen } from "@/components/people/role-screens";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyRoleNew");

/** Add a role (the server allows it; the old portal hid the button). */
export default function NewRolePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewRoleScreen searchParams={searchParams} />;
}
