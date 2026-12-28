import type { ReactNode } from "react";

import { RetryError } from "@/components/companies/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { readMeta, pageCount } from "@/lib/companies/list";

/** A time page whose list could not be loaded: its title and "Try again". */
export function LoadFailed({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} action={action} />
      <RetryError>{message}</RetryError>
    </div>
  );
}

/** Rows and paging of a list answer. */
export function listOf<T>(data: unknown, meta: unknown, paging: { page: number; limit: number }, map: (row: unknown) => T) {
  const rows = (Array.isArray(data) ? data : []).map(map);
  const read = readMeta(meta, paging, rows.length);
  return { rows, total: read.total, totalPages: pageCount(read.total, read.limit) };
}
