import { EditPostPage } from "@/components/company-comms/post-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAnnouncements");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <EditPostPage id="companyAnnouncements" params={params} searchParams={searchParams} />;
}
