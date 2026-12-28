import { panelMetadata } from "@/components/panel/panel-metadata";
import { PersonFormScreen } from "@/components/people/person-form-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupervisors");

/** Edit a site supervisor (inventory §5.5). */
export default async function EditSupervisorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  return <PersonFormScreen kind="supervisor" id={id} searchParams={searchParams} />;
}
