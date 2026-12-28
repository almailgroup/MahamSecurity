import { panelMetadata } from "@/components/panel/panel-metadata";
import { EmployeeDetailsScreen } from "@/components/people/employee-details-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyEmployees");

/** One employee (inventory §4.4). */
export default function EmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <EmployeeDetailsScreen panel="company" params={params} searchParams={searchParams} />;
}
