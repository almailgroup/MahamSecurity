import { panelMetadata } from "@/components/panel/panel-metadata";
import { PeerChecksPage } from "@/components/time/check-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPeerChecks");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PeerChecksPage searchParams={searchParams} />;
}
