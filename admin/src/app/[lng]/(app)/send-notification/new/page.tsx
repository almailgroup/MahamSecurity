import { NewSendPage } from "@/components/content/send-pages";
import { getI18n } from "@/i18n/server";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sends.notification.title") };
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewSendPage kind="notification" searchParams={searchParams} />;
}
