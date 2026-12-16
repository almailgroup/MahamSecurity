"use client";

import { ChevronDown, KeyRound, Languages, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { useI18n } from "@/i18n/client";
import { localeSettings, localizePath, switchLocalePath } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { signOut } from "@/server/actions/auth";
import { rememberLanguage } from "@/server/actions/profile";

import { Avatar } from "../account/avatar";
import { GiveFeedbackItem } from "../comms/give-feedback";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { rememberLocale, useOtherLocales } from "./language-switch";

/** The signed-in person as the top bar shows them. Plain data from the server. */
export type ShellUser = {
  name: string;
  email: string;
  photo: string | null;
  thumb: string | null;
  /** "Platform owner" or "Sub admin", already translated. */
  roleLabel: string;
  /** The role allows changing your own password. */
  canChangePassword: boolean;
};

const itemClass =
  "flex min-h-control-md w-full items-center gap-3 rounded-control px-3 py-2 text-start text-label font-medium text-fg hover:bg-surface-muted cursor-pointer";

/**
 * The signed-in person's name with a menu: Profile, Change password, Two-step sign-in, Language
 * and, apart and in red, Sign out (which asks first).
 */
export function UserMenu({ user }: { user: ShellUser }) {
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
        <Avatar key={user.photo ?? "none"} name={name} photo={user.photo} thumb={user.thumb} />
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
            <bdi>{email}</bdi> · {user.roleLabel}
          </p>
        </div>
        <ul className="flex flex-col gap-1 py-2">
          <li>
            <Link href={localizePath(locale, "/profile")} className={itemClass} onClick={() => setOpen(false)}>
              <UserRound aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
              {t("shell.profile")}
            </Link>
          </li>
          {user.canChangePassword ? (
            <li>
              <Link
                href={localizePath(locale, "/profile/password")}
                className={itemClass}
                onClick={() => setOpen(false)}
              >
                <KeyRound aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
                {t("shell.changePassword")}
              </Link>
            </li>
          ) : null}
          <li>
            <Link
              href={localizePath(locale, "/profile/two-step")}
              className={itemClass}
              onClick={() => setOpen(false)}
            >
              <ShieldCheck aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
              {t("shell.twoStep")}
            </Link>
          </li>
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
        title={t("shell.signOutTitle")}
        message={t("shell.signOutMessage")}
        confirmLabel={t("shell.signOut")}
        cancelLabel={t("shell.stay")}
        returnFocusTo={buttonRef}
        busy={signingOut}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          // The server ends this device's session, clears the cookies and opens sign-in.
          startSignOut(async () => {
            await signOut();
          });
        }}
      />
    </div>
  );
}
