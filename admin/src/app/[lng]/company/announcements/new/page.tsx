import { NewPostPage } from "@/components/company-comms/post-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAnnouncementNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewPostPage id="companyAnnouncementNew" searchParams={searchParams} />;
}
