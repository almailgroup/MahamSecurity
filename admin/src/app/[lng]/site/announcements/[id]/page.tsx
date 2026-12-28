import { PostPage } from "@/components/company-comms/post-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteAnnouncements");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <PostPage id="siteAnnouncements" params={params} searchParams={searchParams} />;
}
