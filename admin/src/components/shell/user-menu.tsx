"use client";

import { ChevronDown, KeyRound, Languages, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { useI18n } from "@/i18n/client";
import { localeSettings, localizePath, switchLocalePath } from "@/i18n/config";
import { cn } from "@/lib/cn";

import { ConfirmDialog } from "../ui/confirm-dialog";
import { rememberLocale, useOtherLocales } from "./language-switch";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");
}

const itemClass =
  "flex min-h-control-md w-full items-center gap-3 rounded-control px-3 py-2 text-start text-label font-medium text-fg hover:bg-surface-muted cursor-pointer";

/**
 * The signed-in person's name with a menu: Profile, Change password, Language and,
 * apart and in red, Sign out (which asks first).
 */
export function UserMenu({ name, email }: { name: string; email: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const others = useOtherLocales();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t("a11y.accountMenu")}: ${name}`}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-control-md items-center gap-2 rounded-control px-2 text-label font-semibold text-fg hover:bg-surface-muted cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="flex size-9 flex-none items-center justify-center rounded-pill bg-brand text-caption font-bold text-on-brand"
        >
          {initials(name)}
        </span>
        <bdi className="hidden max-w-48 text-start sm:inline">{name}</bdi>
        <ChevronDown
          aria-hidden="true"
          className={cn("size-icon flex-none transition-transform", open && "rotate-180")}
          strokeWidth={2.25}
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute end-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-card border border-outline bg-surface p-2 shadow-xl"
      >
        <div className="border-b border-outline px-3 pt-2 pb-3">
          <p className="text-caption text-fg-muted">{t("shell.signedInAs")}</p>
          <p className="text-body font-semibold text-fg">
            <bdi>{name}</bdi>
          </p>
          <p className="text-caption text-fg-muted">
            <bdi>{email}</bdi> · {t("shell.role")}
          </p>
        </div>
        <ul className="flex flex-col gap-1 py-2">
          <li>
            <Link href={localizePath(locale, "/profile")} className={itemClass} onClick={() => setOpen(false)}>
              <UserRound aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
              {t("shell.profile")}
            </Link>
          </li>
          <li>
            <Link
              href={`${localizePath(locale, "/profile")}#password`}
              className={itemClass}
              onClick={() => setOpen(false)}
            >
              <KeyRound aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
              {t("shell.changePassword")}
            </Link>
          </li>
          {others.map((target) => (
            <li key={target}>
              <Link
                href={switchLocalePath(pathname, target)}
                hrefLang={target}
                className={itemClass}
                onClick={() => {
                  rememberLocale(target);
                  setOpen(false);
                }}
              >
                <Languages aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
                <span>
                  {t("shell.language")}: <span lang={target}>{localeSettings[target].nativeName}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline pt-2">
          <button
            type="button"
            className={cn(itemClass, "text-danger-fg hover:bg-danger/10")}
            onClick={() => {
              setOpen(false);
              setConfirming(true);
            }}
          >
            <LogOut aria-hidden="true" className="size-icon-lg flex-none rtl:-scale-x-100" strokeWidth={2} />
            {t("shell.signOut")}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title={t("shell.signOutTitle")}
        message={t("shell.signOutMessage")}
        confirmLabel={t("shell.signOut")}
        cancelLabel={t("shell.stay")}
        returnFocusTo={buttonRef}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          // Sessions arrive in a later batch; for now signing out just opens the sign-in page.
          router.push(localizePath(locale, "/login"));
        }}
      />
    </div>
  );
}
