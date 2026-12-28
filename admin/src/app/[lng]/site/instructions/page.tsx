import { panelMetadata } from "@/components/panel/panel-metadata";
import { InstructionsPage } from "@/components/time/instructions-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteInstructions");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <InstructionsPage id="siteInstructions" searchParams={searchParams} />;
}
