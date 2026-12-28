import { panelMetadata } from "@/components/panel/panel-metadata";
import { InstructionsPage } from "@/components/time/instructions-page";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyInstructions");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <InstructionsPage id="companyInstructions" searchParams={searchParams} />;
}
