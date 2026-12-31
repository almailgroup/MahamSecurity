"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import { Button, ButtonLink, type ButtonVariant } from "./button";
import { ButtonRow } from "./button-row";

export type DataColumn<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** The column that names the row (company name …). Shown as the card title on small screens. */
  primary?: boolean;
  align?: "start" | "end";
  /** Keep short values (numbers, dates) on one line in the table. */
  nowrap?: boolean;
};

export type RowAction<T> = {
  label: string;
  /** Full name for screen readers, which must start with the visible label, e.g. "Open Al Noor Security". */
  accessibleLabel?: (row: T) => string;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  /** Leave the button out for rows where it cannot be used (for example your own account). */
  hidden?: (row: T) => boolean;
} & ({ href: (row: T) => string; onClick?: never } | { onClick: (row: T) => void; href?: never });

/**
 * A table on wide screens (row height 64px or more, sideways scroll when needed, visible row buttons) and
 * stacked cards below 768px. At most two row actions on a row, always visible: no hidden menus.
 * A third may be given when `hidden` keeps every row to two (for example two kinds of "Open").
 */
export function DataList<T>({
  rows,
  columns,
  rowKey,
  actions = [],
  caption,
  className,
  inlineActions = false,
}: {
  rows: T[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  actions?: [RowAction<T>] | [RowAction<T>, RowAction<T>] | [RowAction<T>, RowAction<T>, RowAction<T>] | [];
  caption: string;
  className?: string;
  /** Keep a row's buttons side by side on wide screens (e.g. Open and Delete), never stacked. */
  inlineActions?: boolean;
}) {
  const { t } = useI18n();
  const primary = columns.find((column) => column.primary) ?? columns[0];
  const others = columns.filter((column) => column !== primary);

  const renderAction = (action: RowAction<T>, row: T, index: number) => {
    const key = `${action.label}-${index}`;
    const common = {
      variant: action.variant ?? (index === 0 ? "secondary" : "ghost"),
      size: "md" as const,
      icon: action.icon,
      "aria-label": action.accessibleLabel?.(row),
    };
    if (action.href) {
      return (
        <ButtonLink key={key} {...common} href={action.href(row)}>
          {action.label}
        </ButtonLink>
      );
    }
    return (
      <Button key={key} {...common} onClick={() => action.onClick?.(row)}>
        {action.label}
      </Button>
    );
  };

  return (
    <div className={className}>
      {/* Wide screens: a real table. When the columns don't fit (a narrow window, large text or wide
          fonts) the table scrolls sideways, so the last column and its "Open" button stay reachable. */}
      <div className="hidden overflow-x-auto rounded-card border border-outline bg-surface shadow-card md:block">
        <table className="w-full border-separate border-spacing-0 text-start">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {[primary, ...others].map((column) =>
                column ? (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(
                      "border-b border-outline bg-surface-muted px-4 py-3.5 text-label font-semibold text-fg-muted",
                      column.align === "end" ? "text-end" : "text-start",
                    )}
                  >
                    {column.header}
                  </th>
                ) : null,
              )}
              {actions.length > 0 ? (
                <th
                  scope="col"
                  className="border-b border-outline bg-surface-muted px-4 py-3.5 text-end text-label font-semibold text-fg-muted"
                >
                  {t("a11y.rowActions")}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="h-row transition-colors hover:bg-brand-soft/40">
                {[primary, ...others].map((column, index) =>
                  column ? (
                    <td
                      key={column.key}
                      className={cn(
                        "border-b border-outline px-4 py-3 align-middle text-label text-fg",
                        index === 0 && "text-body font-semibold",
                        column.align === "end" ? "text-end" : "text-start",
                        column.nowrap && "whitespace-nowrap",
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ) : null,
                )}
                {actions.length > 0 ? (
                  <td className="border-b border-outline px-4 py-2 align-middle">
                    <div className={cn("flex justify-end gap-3", inlineActions ? "flex-nowrap items-center" : "flex-wrap")}>
                      {actions.map((action, index) => (action.hidden?.(row) ? null : renderAction(action, row, index)))}
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Small screens: one card per row. */}
      <ul aria-label={caption} className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="flex flex-col gap-3 rounded-card border border-outline bg-surface p-4 shadow-card">
            {primary ? <p className="text-body font-semibold text-fg">{primary.cell(row)}</p> : null}
            {others.length > 0 ? (
              <dl className="grid grid-cols-1 gap-2">
                {others.map((column) => (
                  <div key={column.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <dt className="text-caption font-medium text-fg-muted">{column.header}</dt>
                    <dd className="text-label text-fg">{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {actions.some((action) => !action.hidden?.(row)) ? (
              <ButtonRow>
                {actions.map((action, index) => (action.hidden?.(row) ? null : renderAction(action, row, index)))}
              </ButtonRow>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
