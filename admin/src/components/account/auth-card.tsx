import type { ReactNode } from "react";

import { BrandMark } from "@/components/shell/brand-mark";
import { getI18n } from "@/i18n/server";

/** The white card of the signed-out pages (shared by every panel): brand, an optional step line, the title and one sentence. */
export async function AuthCard({
  title,
  intro,
  step,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** For example "Step 2 of 3". */
  step?: string;
  children: ReactNode;
}) {
  const { t } = await getI18n();
  return (
    <div className="w-full max-w-[32rem] rounded-card border border-outline bg-surface p-6 shadow-raised sm:p-10">
      <BrandMark title={t("welcome.brand")} size="lg" className="mb-8 lg:hidden" />
      {step ? <p className="mb-2 text-label font-semibold text-fg-muted">{step}</p> : null}
      <h1 className="text-title font-bold text-fg">{title}</h1>
      {intro ? <p className="mt-2 mb-8 text-body text-fg-muted">{intro}</p> : <div className="mb-8" />}
      {children}
    </div>
  );
}
