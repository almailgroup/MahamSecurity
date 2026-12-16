import type { Metadata } from "next";
import { cookies } from "next/headers";

import { BrandMark } from "@/components/shell/brand-mark";
import { Notice, type NoticeKind } from "@/components/ui/notice";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { safeNextPath } from "@/lib/next-path";
import { COOKIES } from "@/server/session/session";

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
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; next?: string }>;
}) {
  const { t } = await getI18n();
  const { reason, next } = await searchParams;
  const message = reason ? reasons[reason] : undefined;
  // Coming back to the page during the code step (for example after a reload) keeps that step.
  const codeStep = Boolean((await cookies()).get(COOKIES.twoStep)?.value);
  return (
    <div className="w-full max-w-[32rem] rounded-card border border-outline bg-surface p-6 shadow-sm sm:p-10">
      <BrandMark title={t("app.brand")} subtitle={t("app.panel")} size="lg" className="mb-8" />
      <h1 className="text-title font-bold text-fg">{t("auth.heading")}</h1>
      <p className="mt-2 mb-8 text-body text-fg-muted">{t("auth.intro")}</p>
      {message ? (
        <Notice kind={message.kind} className="mb-6">
          {t(message.key)}
        </Notice>
      ) : null}
      <LoginForm next={safeNextPath(next)} startWithCode={codeStep} />
    </div>
  );
}
