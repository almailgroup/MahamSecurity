import { PostDetailsPage, postTitle } from "@/components/content/post-pages";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: await postTitle("announcements", (await params).id, "caption") };
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <PostDetailsPage kind="announcements" params={params} searchParams={searchParams} />;
}
