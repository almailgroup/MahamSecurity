import { panelMetadata } from "@/components/panel/panel-metadata";
import { SelfiesPage } from "@/components/time/check-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySelfies");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SelfiesPage searchParams={searchParams} />;
}
