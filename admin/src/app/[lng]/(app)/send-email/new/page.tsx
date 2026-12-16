import { NewSendPage } from "@/components/content/send-pages";
import { getI18n } from "@/i18n/server";
import type { SearchParams } from "@/lib/companies/list";

/** The email is sent one recipient after the other inside the request: allow its action 5 minutes. */
export const maxDuration = 300;

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sends.email.title") };
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewSendPage kind="email" searchParams={searchParams} />;
}
