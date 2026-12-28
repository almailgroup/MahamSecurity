import { NotificationsPage } from "@/components/company-comms/notification-page";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyNotifications");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NotificationsPage id="companyNotifications" searchParams={searchParams} />;
}
