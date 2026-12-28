"use client";

import { ChevronDown, KeyRound, Languages, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/account/avatar";
import { GiveFeedbackItem } from "@/components/comms/give-feedback";
import { rememberLocale, useOtherLocales } from "@/components/shell/language-switch";
import type { ShellUser } from "@/components/shell/user-menu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PANEL_PREFIX } from "@/config/panels";
import type { PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import { localeSettings, localizePath, switchLocalePath } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { signOut } from "@/server/actions/auth";
import { rememberLanguage } from "@/server/actions/profile";

const itemClass =
  "flex min-h-control-md w-full items-center gap-3 rounded-control px-3 py-2 text-start text-label font-medium text-fg hover:bg-surface-muted cursor-pointer";

/** The signed-in person in the panel header: My account, password, two-step sign-in, Give feedback, language and Sign out (asks first). */
export function PanelUserMenu({ panel, user }: { panel: PanelName; user: ShellUser }) {
  const { name, email } = user;
  const { t, locale } = useI18n();
  const [signingOut, startSignOut] = useTransition();
  const pathname = usePathname() ?? "/";
  const others = useOtherLocales();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const account = `${PANEL_PREFIX[panel]}/account`;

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

  const link = (href: string, icon: typeof UserRound, label: string) => {
    const Icon = icon;
    return (
      <li>
        <Link href={localizePath(locale, href)} className={itemClass} onClick={() => setOpen(false)}>
          <Icon aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
          {label}
        </Link>
      </li>
    );
  };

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
        <Avatar key={user.photo ?? "none"} name={name} photo={user.photo} thumb={user.thumb} />
        <bdi className="hidden max-w-48 text-start sm:inline">{name}</bdi>
        <ChevronDown aria-hidden="true" className={cn("size-icon flex-none transition-transform", open && "rotate-180")} strokeWidth={2.25} />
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
            {email ? (
              <>
                <bdi>{email}</bdi> ·{" "}
              </>
            ) : null}
            {user.roleLabel}
          </p>
        </div>
        <ul className="flex flex-col gap-1 py-2">
          {link(account, UserRound, t("panel.menu.account"))}
          {user.canChangePassword ? link(`${account}/password`, KeyRound, t("shell.changePassword")) : null}
          {link(`${account}/two-step`, ShieldCheck, t("shell.twoStep"))}
          <GiveFeedbackItem className={itemClass} onPick={() => setOpen(false)} />
          {others.map((target) => (
            <li key={target}>
              <Link
                href={switchLocalePath(pathname, target)}
                hrefLang={target}
                className={itemClass}
                onClick={() => {
                  rememberLocale(target);
                  void rememberLanguage(target).catch(() => undefined);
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
        title={t("panel.signOutTitle")}
        message={t("shell.signOutMessage")}
        confirmLabel={t("shell.signOut")}
        cancelLabel={t("shell.stay")}
        returnFocusTo={buttonRef}
        busy={signingOut}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          // The server ends this device's session, clears the cookies and opens the welcome sign-in.
          startSignOut(async () => {
            await signOut();
          });
        }}
      />
    </div>
  );
}
