import type { Metadata } from "next";
import Image from "next/image";
import { cookies } from "next/headers";

import { Notice, type NoticeKind } from "@/components/ui/notice";
import { StoreButtons } from "@/components/welcome/store-buttons";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { FORCED_REASON_KEYS, isForcedReason } from "@/lib/force-logout";
import { safeNextPath } from "@/lib/next-path";
import { COOKIES } from "@/server/session/session";
import { getPanelSettings } from "@/server/settings";

import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.login.title") };
}

/** Why the person is here, from `?reason=` (set by the app, never free text). */
const reasons: Record<string, { kind: NoticeKind; key: MessageKey }> = {
  ended: { kind: "info", key: "auth.messages.sessionEnded" },
  forced: { kind: "info", key: "auth.messages.forced" },
  "signed-out": { kind: "success", key: "auth.messages.signedOut" },
  reset: { kind: "success", key: "auth.messages.passwordReset" },
  handoff: { kind: "info", key: "welcome.messages.handoff" },
};

function appStoreUrl(): string | null {
  try {
    return getPanelSettings().appStoreUrl || null;
  } catch {
    return null;
  }
}

/**
 * The welcome page: what Maham is, the one sign-in for every panel, the way to the app for guards
 * and site supervisors, and the legal pages. Calm and short, so it reads well on a phone.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; next?: string; why?: string }>;
}) {
  const { t, locale } = await getI18n();
  const { reason, next, why } = await searchParams;
  const message = reason ? reasons[reason] : undefined;
  const messageKey = reason === "forced" && isForcedReason(why) ? FORCED_REASON_KEYS[why] : message?.key;
  // Coming back to the page during the code step (for example after a reload) keeps that step.
  const codeStep = Boolean((await cookies()).get(COOKIES.twoStep)?.value);
  // The legal pages on this same address (C8a), not the old portal.
  const legal = `/${locale}`;
  return (
    <div className="flex w-full max-w-[32rem] flex-col gap-8">
      <div className="flex flex-col items-center gap-3 text-center lg:hidden">
        <Image
          src="/maham-icon.png"
          alt=""
          width={72}
          height={72}
          priority
          className="rounded-control border border-outline bg-logo-bg shadow-card"
        />
        <p className="text-title font-bold text-fg">{t("welcome.brand")}</p>
        <p className="max-w-[26rem] text-body text-fg-muted">{t("welcome.tagline")}</p>
      </div>

      <section
        aria-labelledby="sign-in-heading"
        className="rounded-card border border-outline bg-surface p-6 shadow-raised sm:p-10"
      >
        <h1 id="sign-in-heading" className="text-title font-bold text-fg">
          {t("auth.heading")}
        </h1>
        <p className="mt-2 mb-8 text-body text-fg-muted">{t("welcome.intro")}</p>
        {message && messageKey ? (
          <Notice kind={message.kind} className="mb-6">
            {t(messageKey)}
          </Notice>
        ) : null}
        <LoginForm next={safeNextPath(next)} startWithCode={codeStep} appStoreUrl={appStoreUrl()} />
      </section>

      <section aria-labelledby="app-heading" className="flex flex-col items-center gap-4 text-center">
        <h2 id="app-heading" className="text-heading font-semibold text-fg">
          {t("welcome.app.heading")}
        </h2>
        <StoreButtons appStoreUrl={appStoreUrl()} />
      </section>

      <nav aria-label={t("welcome.legal.label")} className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <a href={`${legal}/privacy-policy`} className="inline-flex min-h-control-md items-center text-body text-fg-muted underline hover:text-fg">
          {t("welcome.legal.privacy")}
        </a>
        <a href={`${legal}/terms-conditions`} className="inline-flex min-h-control-md items-center text-body text-fg-muted underline hover:text-fg">
          {t("welcome.legal.terms")}
        </a>
      </nav>
    </div>
  );
}
