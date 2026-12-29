import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Notice } from "@/components/ui/notice";
import { PassHeading, VisitorPassView } from "@/components/public/visitor-pass";
import { getI18n } from "@/i18n/server";
import { passCodeOf } from "@/lib/public/visitor-pass";
import { visitorPassQr } from "@/server/ops/visitor-pass";
import { loadPublicPass } from "@/server/public";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("publicPages.pass.title") };
}

/**
 * The public visitor pass, no sign-in (ops inventory §2.5): `/{lng}/visitor-pass/{id}` with the
 * record id or the pass number. The QR in the apps and on this page holds this page's address.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const code = passCodeOf(id);
  if (!code) notFound();
  const { t, locale } = await getI18n();
  const result = await loadPublicPass(code, locale);
  if (result.kind === "missing") notFound();
  if (result.kind === "failed") {
    return (
      <div className="flex flex-col gap-5">
        <PassHeading />
        <Notice
          kind="error"
          action={
            <a
              href={`/${locale}/visitor-pass/${encodeURIComponent(code)}`}
              className="inline-flex min-h-control-md items-center rounded-control px-3 text-body font-medium text-brand underline underline-offset-4 hover:bg-surface-muted"
            >
              {t("publicPages.legal.tryAgain")}
            </a>
          }
        >
          {t("publicPages.pass.failed")}
        </Notice>
      </div>
    );
  }
  const qr = await visitorPassQr(result.pass.code);
  return <VisitorPassView pass={result.pass} qr={qr} now={result.now} />;
}
