import { panelMetadata } from "@/components/panel/panel-metadata";
import { HolidaysPage } from "@/components/setup/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySettingsHolidays");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <HolidaysPage searchParams={searchParams} />;
}
