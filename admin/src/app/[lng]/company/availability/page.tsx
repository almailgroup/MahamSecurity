import { panelMetadata } from "@/components/panel/panel-metadata";
import { AvailabilityPage } from "@/components/time/availability-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAvailability");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AvailabilityPage searchParams={searchParams} />;
}
