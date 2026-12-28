import { CmsEditPage } from "@/components/company-comms/cms-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyCms");

export default function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  return <CmsEditPage id="companyCms" params={params} searchParams={searchParams} />;
}
