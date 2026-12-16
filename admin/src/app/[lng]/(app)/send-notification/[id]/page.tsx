import { SendDetailsPage, sendTitle } from "@/components/content/send-pages";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: await sendTitle("notification", (await params).id) };
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <SendDetailsPage kind="notification" params={params} searchParams={searchParams} />;
}
