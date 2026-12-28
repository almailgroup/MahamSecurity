import { panelMetadata } from "@/components/panel/panel-metadata";
import { EmployeesScreen } from "@/components/people/employees-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyEmployees");

/** The company's employees (inventory §4.1). */
export default function CompanyEmployeesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <EmployeesScreen panel="company" searchParams={searchParams} />;
}
