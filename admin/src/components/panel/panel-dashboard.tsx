import Link from "next/link";
import type { ReactNode } from "react";

import { Section } from "@/components/ui/section";
import { oldPortalPage, type PanelName } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/companies/format";
import { todayNewPath, type ShownTile, type TodayCounts, type Workforce } from "@/lib/panel/dashboard";

/*
 * Parts of the Company and Site dashboards (Server Components). Lists that are not rebuilt yet
 * open in the old portal, in a new tab, and say so to screen readers.
 */

const box = "relative flex min-h-24 flex-col gap-2 overflow-hidden rounded-card border p-4 sm:p-5";
const linkHover = "transition-colors hover:border-brand hover:bg-brand-soft focus-visible:border-brand";

/** A number in a card. With `href` the whole card opens it in the old portal, in a new tab. */
export function CountCard({
  label,
  value,
  detail,
  href,
  accessibleLabel,
  highlight,
  sameTab,
}: {
  label: string;
  value: string;
  detail?: string[];
  href?: string | null;
  accessibleLabel?: string;
  /** Waiting for someone: a stronger border. */
  highlight?: boolean;
  /** A page of this portal: opens in the same tab. */
  sameTab?: boolean;
}) {
  const body = (
    <>
      <span className="text-label font-medium text-fg-muted">{label}</span>
      <span className="text-title font-bold text-fg tabular-nums">{value}</span>
      {(detail ?? []).map((line) => (
        <span key={line} className="text-caption text-fg-muted">
          {line}
        </span>
      ))}
    </>
  );
  /* Waiting for someone: an amber strip along the top and a light amber tint. */
  const border = highlight
    ? "border-pending/60 bg-pending-soft before:absolute before:inset-x-0 before:top-0 before:h-1.5 before:bg-pending"
    : "border-outline bg-surface-muted/60";
  if (href && sameTab) {
    return (
      <Link href={href} aria-label={accessibleLabel} className={cn(box, border, linkHover)}>
        {body}
      </Link>
    );
  }
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={accessibleLabel}
        className={cn(box, border, linkHover)}
      >
        {body}
      </a>
    );
  }
  return <div className={cn(box, border)}>{body}</div>;
}

export function CardGrid({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("grid gap-3 sm:gap-4", wide ? "grid-cols-2 xl:grid-cols-4" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3")}>{children}</div>
  );
}

/** "Needs your action": one card per pending count the role may see; a count above 0 opens its list. */
export async function NeedsAction({ panel, tiles }: { panel: PanelName; tiles: ShownTile[] }) {
  const { t, locale, intlLocale } = await getI18n();
  const waiting = tiles.reduce((sum, tile) => sum + tile.count, 0);
  // Waiting tiles first, each group in the old dashboard's order.
  const ordered = [...tiles].sort((a, b) => Number(b.count > 0) - Number(a.count > 0));
  return (
    <Section
      id="needs-action"
      title={t("panel.dashboard.needsAction")}
      description={
        tiles.length === 0
          ? t("panel.dashboard.noTiles")
          : waiting === 0
            ? t("panel.dashboard.nothing")
            : tiles.some((tile) => tile.newPath)
              ? t("time.dashboard.needsActionHelp")
              : t("panel.dashboard.needsActionHelp")
      }
    >
      {tiles.length > 0 ? (
        <CardGrid>
          {ordered.map((tile) => {
            const label = t(tile.labelKey);
            return (
              <CountCard
                key={tile.id}
                label={label}
                value={formatCount(tile.count, intlLocale)}
                highlight={tile.count > 0}
                href={tile.count > 0 ? (tile.newPath ? localizePath(locale, tile.newPath) : oldPortalPage(panel, locale, tile.oldPath)) : null}
                sameTab={Boolean(tile.newPath)}
                accessibleLabel={tile.newPath ? t("time.dashboard.open", { count: tile.count, label }) : t("panel.dashboard.open", { count: tile.count, label })}
              />
            );
          })}
        </CardGrid>
      ) : null}
    </Section>
  );
}

/** Today's attendance for one workforce, in four numbers. */
export async function TodayGroup({
  panel,
  workforce,
  counts,
}: {
  panel: PanelName;
  workforce: Workforce;
  counts: TodayCounts;
}) {
  const { t, locale, intlLocale } = await getI18n();
  const parts: [keyof TodayCounts, string][] = [
    ["onTime", t("panel.dashboard.onTime")],
    ["late", t("panel.dashboard.late")],
    ["absent", t("panel.dashboard.absent")],
    ["onLeave", t("panel.dashboard.onLeave")],
  ];
  const title = t(workforce === "employee" ? "panel.dashboard.employees" : "panel.dashboard.siteSupervisors");
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-body font-semibold text-fg">{title}</h3>
      <CardGrid wide>
        {parts.map(([kind, label]) => {
          const count = counts[kind];
          return (
            <CountCard
              key={kind}
              label={label}
              value={formatCount(count, intlLocale)}
              href={count > 0 ? localizePath(locale, todayNewPath(panel, workforce, kind)) : null}
              sameTab
              accessibleLabel={t("time.dashboard.openToday", { count, label: `${title}, ${label}` })}
            />
          );
        })}
      </CardGrid>
    </div>
  );
}
