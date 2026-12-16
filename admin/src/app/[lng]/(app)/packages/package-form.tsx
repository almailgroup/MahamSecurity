"use client";

import { Check, PackagePlus } from "lucide-react";
import { useRouter } from "next/navigation";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { packageSchema } from "@/lib/companies/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { addPackage, editPackage } from "@/server/actions/packages";

type FormPackage = { id: string; title: string; amount: number; guardLimit: number; siteLimit: number };

/** Add or edit a package on its own page. After saving, back to the list as it was, with a message. */
export function PackageForm({ entry, backHref }: { entry?: FormPackage; backHref: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(packageSchema);
  const adding = !entry;

  const onSubmit = form.submit(
    (values) => (entry ? editPackage({ id: entry.id, values }) : addPackage({ values })),
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onChange={form.handleChange}
      className="flex max-w-2xl flex-col gap-6 rounded-card border border-outline bg-surface p-5 sm:p-6"
    >
      {entry ? <Notice>{t("packages.form.editNote")}</Notice> : null}
      <TextField
        name="title"
        label={t("packages.form.title")}
        help={t("packages.form.titleHelp")}
        error={form.fieldError("title")}
        defaultValue={entry?.title}
        autoComplete="off"
        maxLength={60}
        autoFocus={adding}
      />
      <TextField
        name="amount"
        label={t("packages.form.amount")}
        help={t("packages.form.amountHelp")}
        error={form.fieldError("amount")}
        defaultValue={entry ? String(entry.amount) : undefined}
        inputMode="decimal"
        autoComplete="off"
        dir="ltr"
        maxLength={12}
      />
      <TextField
        name="guardLimit"
        label={t("packages.form.guardLimit")}
        help={t("packages.form.limitHelp")}
        error={form.fieldError("guardLimit")}
        defaultValue={entry ? String(entry.guardLimit) : undefined}
        inputMode="numeric"
        autoComplete="off"
        dir="ltr"
        maxLength={5}
      />
      <TextField
        name="siteLimit"
        label={t("packages.form.siteLimit")}
        help={t("packages.form.limitHelp")}
        error={form.fieldError("siteLimit")}
        defaultValue={entry ? String(entry.siteLimit) : undefined}
        inputMode="numeric"
        autoComplete="off"
        dir="ltr"
        maxLength={5}
      />

      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />

      <ButtonRow>
        <Button type="submit" size="lg" icon={adding ? PackagePlus : Check} busy={form.pending}>
          {adding ? t("packages.form.saveAdd") : t("packages.form.saveEdit")}
        </Button>
        <AreaLink href={backHref} variant="secondary">
          {t("packages.form.cancel")}
        </AreaLink>
      </ButtonRow>
    </form>
  );
}
