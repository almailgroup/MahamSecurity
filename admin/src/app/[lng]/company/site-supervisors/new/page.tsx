import { panelMetadata } from "@/components/panel/panel-metadata";
import { PersonFormScreen } from "@/components/people/person-form-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupervisorNew");

/** Add a site supervisor (inventory §5.5). */
export default function NewSupervisorPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PersonFormScreen kind="supervisor" searchParams={searchParams} />;
}
