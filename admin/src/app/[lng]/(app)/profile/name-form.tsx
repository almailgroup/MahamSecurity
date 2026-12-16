"use client";

import { Save } from "lucide-react";
import { z } from "zod";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/lib/use-server-form";
import { saveName } from "@/server/actions/profile";

const nameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "account.details.errors.nameRequired" })
    .min(2, { error: "account.details.errors.nameLength" })
    .max(50, { error: "account.details.errors.nameLength" }),
});

export function NameForm({ name }: { name: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(nameSchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-4 border-t border-outline pt-5"
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveName(values),
        (result) => toast.success(result.message ?? t("account.details.nameSaved")),
      )}
    >
      <TextField
        name="name"
        label={t("account.details.name")}
        defaultValue={name}
        autoComplete="name"
        maxLength={50}
        error={form.fieldError("name")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
        <Button type="submit" size="md" icon={Save} busy={form.pending}>
          {t("account.details.saveName")}
        </Button>
      </div>
    </form>
  );
}
