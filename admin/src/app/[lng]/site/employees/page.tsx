import { panelMetadata } from "@/components/panel/panel-metadata";
import { EmployeesScreen } from "@/components/people/employees-screen";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteEmployees");

/** The signed-in site's employees, read only (inventory §4.1, Site Management). */
export default function SiteEmployeesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <EmployeesScreen panel="site" searchParams={searchParams} />;
}
