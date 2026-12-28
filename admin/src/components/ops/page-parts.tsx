import { FileQuestion } from "lucide-react";
import type { ReactNode } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { firstParam, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import type { OpsPage } from "@/server/ops/page";

export { listOf, LoadFailed } from "@/components/time/page-parts";

/** "Back" to the list as it was (its filters from `?from=`), and the page shown for a missing item. */
export function detailFrame(page: OpsPage, query: SearchParams, title: string, backLabel: string) {
  const back = safeReturnPath(firstParam(query.from), page.base);
  const link = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {backLabel}
    </AreaLink>
  );
  return { back, link, notFound: (text: string) => <Missing title={title} link={link} text={text} /> };
}

function Missing({ title, link, text }: { title: string; link: ReactNode; text: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} action={link} />
      <EmptyState icon={FileQuestion}>{text}</EmptyState>
    </div>
  );
}
