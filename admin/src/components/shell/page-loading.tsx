import { LoaderCircle } from "lucide-react";

import { getI18n } from "@/i18n/server";

/**
 * What a page shows the moment someone opens it from the menu or a link, while its data comes from
 * the server: the word "Loading…" and grey shapes where the title, a card and its rows will be.
 * Every page folder's loading.tsx uses it (a test checks that none is missing), so Next.js can
 * show it at once and keep the menu and top bar in place.
 */
export async function PageLoading() {
  const { t } = await getI18n();
  return (
    <div role="status" className="flex flex-col gap-6">
      <p className="inline-flex items-center gap-3 text-label font-medium text-fg-muted">
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" strokeWidth={2.25} />
        {t("common.loading")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <div className="skeleton h-9 w-80 max-w-full rounded-control" />
        <div className="skeleton h-5 w-[32rem] max-w-full rounded-control" />
      </div>
      <div
        aria-hidden="true"
        className="flex flex-col gap-4 rounded-card border border-outline bg-surface p-5 shadow-card sm:p-7"
      >
        <div className="skeleton h-7 w-56 max-w-full rounded-control" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton h-24 rounded-card" />
          ))}
        </div>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton h-row rounded-control" />
        ))}
      </div>
    </div>
  );
}
