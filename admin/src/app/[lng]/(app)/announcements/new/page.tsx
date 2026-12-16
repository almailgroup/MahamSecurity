import { NewPostPage } from "@/components/content/post-pages";
import { getI18n } from "@/i18n/server";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("content.kinds.announcements.addTitle") };
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewPostPage kind="announcements" searchParams={searchParams} />;
}
