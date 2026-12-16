import { PostListPage } from "@/components/content/post-pages";
import { pageMetadata } from "@/components/shell/placeholder-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = pageMetadata("announcements");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PostListPage kind="announcements" searchParams={searchParams} />;
}
