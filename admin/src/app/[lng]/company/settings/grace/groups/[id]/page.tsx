import { panelMetadata } from "@/components/panel/panel-metadata";
import { GraceGroupPage } from "@/components/setup/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySettingsGrace");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <GraceGroupPage params={params} searchParams={searchParams} />;
}
