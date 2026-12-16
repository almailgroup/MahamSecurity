import { PostListPage } from "@/components/content/post-pages";
import { pageMetadata } from "@/components/shell/placeholder-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = pageMetadata("news");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PostListPage kind="news" searchParams={searchParams} />;
}
