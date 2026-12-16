import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { feedbackAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { readFeedbackFilters, toFeedbackList, viewUserTypes } from "@/lib/feedback/feedback";
import { listHref, pageCount, readMeta, searchPattern, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { FeedbackList } from "./feedback-list";

export const generateMetadata = pageMetadata("feedback");

/** Feedback (inventory-admin-comms §8): ratings and comments, one view per kind of sender. */
export default async function FeedbackPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(feedbackAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readFeedbackFilters(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/feedback");
  const result = await pageApi<unknown>("/feedback/get-feedbacks", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? searchPattern(filters.search) : undefined,
      rating: filters.rating || undefined,
      topic: filters.topic || undefined,
      userType: viewUserTypes[filters.view],
    },
  });
  const rows = result.ok ? toFeedbackList(result.data) : [];
  const meta = readMeta(result.ok ? result.meta : null, filters, rows.length);
  if (result.ok && rows.length === 0 && filters.page > 1 && meta.total > 0) {
    redirect(
      listHref(base, {
        from: filters.view === "companies" ? "" : filters.view,
        topic: filters.topic,
        rating: filters.rating,
        search: filters.search,
        limit: filters.limit,
        page: pageCount(meta.total, filters.limit),
      }),
    );
  }
  return (
    <>
      <PageHeader title={t("pages.feedback.title")} description={t("feedback.description")} />
      {result.ok ? <FeedbackList rows={rows} meta={meta} filters={filters} base={base} /> : <RetryError>{t("feedback.loadFailed")}</RetryError>}
    </>
  );
}
