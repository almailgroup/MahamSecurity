import { panelMetadata } from "@/components/panel/panel-metadata";
import { PersonFormScreen } from "@/components/people/person-form-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyEmployeeNew");

/** Add an employee (inventory §4.2). */
export default function NewEmployeePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PersonFormScreen kind="employee" searchParams={searchParams} />;
}
