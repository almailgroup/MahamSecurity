"use client";

import { ExternalLink, LayoutDashboard, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";

import { useShellState } from "@/components/shell/shell-state";
import { CountBadge } from "@/components/ui/status-badge";
import { commsIcons } from "@/components/company-comms/menu-icons";
import { opsIcons } from "@/components/ops/menu-icons";
import { payIcons } from "@/components/pay/menu-icons";
import { peopleIcons } from "@/components/people/menu-icons";
import { setupIcons } from "@/components/setup/menu-icons";
import { timeIcons } from "@/components/time/menu-icons";
import { panelItemHref, visiblePanelMenu, type PanelIcon, type PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import { localizePath, stripLocale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { MenuLink } from "@/components/shell/menu-link";

const icons = { dashboard: LayoutDashboard, account: UserRound, oldPortal: ExternalLink, ...timeIcons, ...peopleIcons, ...payIcons, ...opsIcons, ...setupIcons, ...commsIcons } as const satisfies Record<PanelIcon, unknown>;

const isActive = (href: string, path: string) => path === href || path.startsWith(`${href}/`);

/**
 * The Company or Site panel menu, in the sidebar and the drawer. Words always show next to icons;
 * only items the person may open are listed. "More pages (old portal)" opens in a new tab and says so.
 */
export function PanelNav({
  panel,
  idPrefix,
  onNavigate,
}: {
  panel: PanelName;
  idPrefix: string;
  onNavigate?: () => void;
}) {
  const { t, locale } = useI18n();
  const path = stripLocale(usePathname() ?? "/");
  const { viewer, counts } = useShellState();
  const groups = visiblePanelMenu(panel, viewer);
  const itemClass = "relative flex min-h-control-md items-center gap-3 rounded-control px-3 py-2 text-label transition-colors";

  return (
    <nav aria-label={t("a11y.mainMenu")} className="flex flex-col gap-5 px-3 py-4">
      {groups.map((group) => {
        const headingId = `${idPrefix}-${group.id}`;
        return (
          <div key={group.id} className="flex flex-col gap-1">
            <p id={headingId} className="px-3 pb-1 text-caption font-semibold tracking-wide text-fg-muted">
              {t(group.labelKey)}
            </p>
            <ul aria-labelledby={headingId} className="flex flex-col gap-1">
              {group.items.map((entry) => {
                const Icon = icons[entry.icon];
                if (entry.kind === "external") {
                  const helpId = `${idPrefix}-${entry.id}-help`;
                  return (
                    <li key={entry.id} className="flex flex-col gap-1">
                      <a
                        href={panelItemHref(entry, locale)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-describedby={helpId}
                        onClick={onNavigate}
                        className={cn(itemClass, "font-medium text-fg hover:bg-surface-muted")}
                      >
                        <Icon aria-hidden="true" className="size-icon-lg flex-none rtl:-scale-x-100" strokeWidth={2} />
                        <span className="min-w-0 flex-1">
                          {t(entry.labelKey)}
                          <span className="sr-only"> ({t("panel.menu.newTab")})</span>
                        </span>
                      </a>
                      <p id={helpId} className="px-3 text-caption text-fg-muted">
                        {t(entry.helpKey)}
                      </p>
                    </li>
                  );
                }
                const href = panelItemHref(entry, locale);
                const active = isActive(href, path);
                const count = entry.countKey ? (counts[entry.countKey] ?? 0) : 0;
                return (
                  <li key={entry.id}>
                    <MenuLink
                      href={localizePath(locale, href)}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={cn(
                        itemClass,
                        active
                          ? "bg-brand-soft font-bold text-on-brand-soft before:absolute before:inset-y-2 before:start-0 before:w-1 before:rounded-pill before:bg-brand"
                          : "font-medium text-fg hover:bg-surface-muted",
                      )}
                    >
                      <Icon aria-hidden="true" className={cn("size-icon-lg flex-none", active ? "text-brand" : "text-fg-muted")} strokeWidth={active ? 2.5 : 2} />
                      <span className="min-w-0 flex-1">{t(entry.labelKey)}</span>
                      {count > 0 ? (
                        <>
                          <CountBadge count={count} />
                          <span className="sr-only">, {t("a11y.newItems", { count })}</span>
                        </>
                      ) : null}
                    </MenuLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
