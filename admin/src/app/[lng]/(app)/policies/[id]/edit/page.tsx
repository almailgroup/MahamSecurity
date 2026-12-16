import { EditPostPage } from "@/components/content/post-pages";
import { getI18n } from "@/i18n/server";
import type { SearchParams } from "@/lib/companies/list";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("content.kinds.policies.editTitle") };
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return <EditPostPage kind="policies" params={params} searchParams={searchParams} />;
}
