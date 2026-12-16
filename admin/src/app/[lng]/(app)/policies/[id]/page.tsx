import { PostDetailsPage, postTitle } from "@/components/content/post-pages";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: await postTitle("policies", (await params).id, "caption") };
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <PostDetailsPage kind="policies" params={params} searchParams={searchParams} />;
}
