import { PostsPage } from "@/components/company-comms/post-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteAnnouncements");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PostsPage id="siteAnnouncements" searchParams={searchParams} />;
}
