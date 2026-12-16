"use client";

import { ArrowLeft, Check } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { CodeInput } from "@/components/account/code-input";
import { FormProblem } from "@/components/account/form-problem";
import { ResendCode } from "@/components/account/resend-code";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/lib/use-server-form";
import { checkResetCode, restartPasswordReset, sendNewResetCode } from "@/server/actions/password-reset";

import { codeSchema } from "../../login/login-schema";

export function ResetCodeForm({ sentAt: firstSentAt }: { sentAt: number }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(codeSchema(4));
  const formRef = useRef<HTMLFormElement>(null);
  const [sentAt, setSentAt] = useState(firstSentAt);
  const [resending, startResend] = useTransition();
  const [leaving, startLeaving] = useTransition();

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit((values) => checkResetCode(values))}
    >
      <CodeInput
        length={4}
        label={t("auth.forgot.codeLabel")}
        error={form.fieldError("code")}
        autoFocus
        disabled={form.pending}
        onComplete={() => requestAnimationFrame(() => formRef.current?.requestSubmit())}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <Button type="submit" size="lg" icon={Check} fullWidth busy={form.pending}>
        {t("auth.forgot.checkCode")}
      </Button>
      <ResendCode
        sentAt={sentAt}
        busy={resending}
        labelKey="auth.forgot.resend"
        waitKey="auth.forgot.resendWait"
        onResend={() =>
          startResend(async () => {
            const result = await sendNewResetCode();
            if (result.ok) {
              setSentAt(result.data.sentAt);
              if (result.message) toast.success(result.message);
            } else form.showFailure(result.error);
          })
        }
      />
      <Button
        variant="secondary"
        size="lg"
        icon={ArrowLeft}
        flipIconInRtl
        fullWidth
        busy={leaving}
        onClick={() => startLeaving(async () => restartPasswordReset())}
      >
        {t("auth.forgot.otherContact")}
      </Button>
    </form>
  );
}
