import { panelMetadata } from "@/components/panel/panel-metadata";
import { AttendancePage } from "@/components/time/attendance-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAttendance");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AttendancePage id="companyAttendance" searchParams={searchParams} />;
}
