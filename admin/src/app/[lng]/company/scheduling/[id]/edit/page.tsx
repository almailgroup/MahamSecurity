import type { Metadata } from "next";

import { ScheduleEditPage } from "@/components/time/scheduling-pages";
import { getI18n } from "@/i18n/server";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("time.scheduling.editTitle") };
}

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <ScheduleEditPage params={params} searchParams={searchParams} />;
}
