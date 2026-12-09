"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActiveItem, menu, visibleMenu, type MenuCounts, type Permission } from "@/config/menu";
import { useI18n } from "@/i18n/client";
import { localizePath, stripLocale } from "@/i18n/config";
import { cn } from "@/lib/cn";

import { CountBadge } from "../ui/status-badge";

/**
 * The menu, used by the static sidebar and the drawer. Words always show next to icons.
 * The current page has a filled background and bold text.
 */
export function NavMenu({
  permissions,
  counts,
  onNavigate,
  idPrefix,
}: {
  /** The signed-in person's permissions; null for the platform owner (sees everything). */
  permissions: readonly Permission[] | null;
  counts: MenuCounts;
  /** Called when an item is chosen (the drawer closes itself). */
  onNavigate?: () => void;
  /** Keeps heading ids unique when the menu is in the page twice. */
  idPrefix: string;
}) {
  const { t, locale } = useI18n();
  const path = stripLocale(usePathname() ?? "/");
  const groups = visibleMenu(menu, permissions);

  return (
    <nav aria-label={t("a11y.mainMenu")} className="flex flex-col gap-5 px-3 py-4">
      {groups.map((group) => {
        const headingId = `${idPrefix}-${group.id}`;
        return (
          <div key={group.id} className="flex flex-col gap-1">
            <p id={headingId} className="px-3 pb-1 text-caption font-semibold text-fg-muted">
              {t(group.labelKey)}
            </p>
            <ul aria-labelledby={headingId} className="flex flex-col gap-1">
              {group.items.map((entry) => {
                const active = isActiveItem(entry.href, path);
                const count = entry.countKey ? (counts[entry.countKey] ?? 0) : 0;
                const Icon = entry.icon;
                return (
                  <li key={entry.id}>
                    <Link
                      href={localizePath(locale, entry.href)}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={cn(
                        "flex min-h-control-md items-center gap-3 rounded-control px-3 py-2 text-label transition-colors",
                        active
                          ? "bg-selected font-bold text-on-selected"
                          : "font-medium text-fg hover:bg-surface-muted",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={active ? 2.5 : 2} />
                      <span className="min-w-0 flex-1">{t(entry.labelKey)}</span>
                      {count > 0 ? (
                        <>
                          <CountBadge count={count} className={active ? "bg-on-selected text-selected" : undefined} />
                          <span className="sr-only">, {t("a11y.newItems", { count })}</span>
                        </>
                      ) : null}
                    </Link>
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
