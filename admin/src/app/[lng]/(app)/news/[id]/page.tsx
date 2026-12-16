import { PostDetailsPage, postTitle } from "@/components/content/post-pages";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: await postTitle("news", (await params).id, "caption") };
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <PostDetailsPage kind="news" params={params} searchParams={searchParams} />;
}
