import { panelMetadata } from "@/components/panel/panel-metadata";
import { AttendanceDayPage } from "@/components/time/attendance-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAttendance");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <AttendanceDayPage id="companyAttendance" params={params} searchParams={searchParams} />;
}
