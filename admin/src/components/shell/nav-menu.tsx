"use client";

import { usePathname } from "next/navigation";

import { isActiveItem, menu, visibleMenu } from "@/config/menu";
import { useI18n } from "@/i18n/client";
import { localizePath, stripLocale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { MenuLink } from "./menu-link";

import { CountBadge } from "../ui/status-badge";
import { useShellState } from "./shell-state";

/**
 * The menu, used by the static sidebar and the drawer. Words always show next to icons.
 * The current page has a filled background and bold text. Only items the person may open are
 * listed (the same rules as the page guards).
 */
export function NavMenu({
  onNavigate,
  idPrefix,
}: {
  /** Called when an item is chosen (the drawer closes itself). */
  onNavigate?: () => void;
  /** Keeps heading ids unique when the menu is in the page twice. */
  idPrefix: string;
}) {
  const { t, locale } = useI18n();
  const path = stripLocale(usePathname() ?? "/");
  const { viewer, counts } = useShellState();
  const groups = visibleMenu(menu, viewer);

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
                const active = isActiveItem(entry.href, path);
                const count = entry.countKey ? (counts[entry.countKey] ?? 0) : 0;
                const Icon = entry.icon;
                return (
                  <li key={entry.id}>
                    <MenuLink
                      href={localizePath(locale, entry.href)}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={cn(
                        "relative flex min-h-control-md items-center gap-3 rounded-control px-3 py-2 text-label transition-colors",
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
