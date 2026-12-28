import { panelMetadata } from "@/components/panel/panel-metadata";
import { GracePage } from "@/components/setup/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySettingsGrace");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <GracePage searchParams={searchParams} />;
}
