import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeaveNewPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyLeaveNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <LeaveNewPage searchParams={searchParams} />;
}
