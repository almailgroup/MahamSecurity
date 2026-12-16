import { SendHistoryPage } from "@/components/content/send-pages";
import { pageMetadata } from "@/components/shell/placeholder-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = pageMetadata("sendNotification");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <SendHistoryPage kind="notification" searchParams={searchParams} />;
}
