import { panelMetadata } from "@/components/panel/panel-metadata";
import { PersonFormScreen } from "@/components/people/person-form-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyEmployees");

/** Edit an employee (inventory §4.3). */
export default async function EditEmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  return <PersonFormScreen kind="employee" id={id} searchParams={searchParams} />;
}
