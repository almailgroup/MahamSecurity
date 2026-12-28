import { panelMetadata } from "@/components/panel/panel-metadata";
import { ShiftsPage } from "@/components/time/shifts-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteShifts");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ShiftsPage id="siteShifts" searchParams={searchParams} />;
}
