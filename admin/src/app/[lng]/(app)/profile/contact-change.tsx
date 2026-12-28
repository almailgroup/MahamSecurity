"use client";

import { ArrowLeft, Check, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { z } from "zod";

import { CodeInput } from "@/components/account/code-input";
import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { ResendCode } from "@/components/account/resend-code";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useServerForm } from "@/lib/use-server-form";
import { codeSchema, emailOnlySchema, mobileOnlySchema } from "@/app/[lng]/(auth)/login/login-schema";
import {
  cancelContactChange,
  checkContactCode,
  resendContactCode,
  sendCurrentContactCode,
  sendNewContactCode,
  type ContactStep,
} from "@/server/actions/profile";

const stageNumber: Record<ContactStep["stage"], number> = { start: 1, "old-code": 2, "new-value": 3, "new-code": 4 };
const emptySchema = z.object({});

/**
 * Changing your own email address or mobile number, as one page with a step line:
 * 1 send a code to the current one · 2 enter it · 3 enter the new one · 4 enter the code sent to it.
 */
export function ContactChange({
  type,
  current,
  initial,
  accountPath = "/profile",
}: {
  type: "email" | "mobile";
  current: string;
  initial: ContactStep;
  /** The account page to go back to (the Company and Site panels have their own). */
  accountPath?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<ContactStep>(initial);
  const [leaving, startLeaving] = useTransition();
  const [resending, startResend] = useTransition();
  const isEmail = type === "email";
  const backToProfile = () => router.push(localizePath(locale, accountPath));

  const startForm = useServerForm(emptySchema);
  const codeForm = useServerForm(codeSchema(4));
  const newForm = useServerForm(isEmail ? emailOnlySchema : mobileOnlySchema);
  const codeRef = useRef<HTMLFormElement>(null);

  const cancel = (
    <Button
      variant="ghost"
      size="md"
      icon={ArrowLeft}
      flipIconInRtl
      busy={leaving}
      onClick={() =>
        startLeaving(async () => {
          await cancelContactChange();
          backToProfile();
        })
      }
    >
      {t("account.contact.cancel")}
    </Button>
  );

  return (
    <Section
      title={t(isEmail ? "pages.changeEmail.title" : "pages.changeMobile.title")}
      description={t("account.contact.step", { step: stageNumber[step.stage] })}
      className="max-w-form"
    >
      {step.stage === "start" ? (
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={startForm.submit(() => sendCurrentContactCode({ type }), (result) => setStep(result.data))}
        >
          <p className="text-body text-fg">
            {t(isEmail ? "account.contact.oldIntroEmail" : "account.contact.oldIntroMobile", { contact: current })}
          </p>
          <FormProblem problem={startForm.problem} onRetry={startForm.retry} retrying={startForm.pending} />
          <Button type="submit" size="lg" icon={Send} flipIconInRtl fullWidth busy={startForm.pending}>
            {t("account.contact.sendCode")}
          </Button>
          {cancel}
        </form>
      ) : null}

      {step.stage === "old-code" || step.stage === "new-code" ? (
        <form
          key={step.stage}
          ref={codeRef}
          noValidate
          className="flex flex-col gap-6"
          onChange={codeForm.handleChange}
          onSubmit={codeForm.submit(
            (values) => checkContactCode(values),
            (result) => {
              if (result.data.done) {
                toast.success(result.message ?? t(isEmail ? "account.contact.doneEmail" : "account.contact.doneMobile"));
                backToProfile();
              } else setStep(result.data);
            },
          )}
        >
          <p className="text-body text-fg">
            {t("account.contact.codeIntro", { contact: step.contact })}
          </p>
          <CodeInput
            length={4}
            label={t("account.contact.codeLabel")}
            error={codeForm.fieldError("code")}
            autoFocus
            disabled={codeForm.pending}
            onComplete={() => requestAnimationFrame(() => codeRef.current?.requestSubmit())}
          />
          <FormProblem problem={codeForm.problem} onRetry={codeForm.retry} retrying={codeForm.pending} />
          <Button type="submit" size="lg" icon={Check} fullWidth busy={codeForm.pending}>
            {t("account.contact.checkCode")}
          </Button>
          <ResendCode
            sentAt={step.sentAt}
            busy={resending}
            labelKey="account.contact.resend"
            waitKey="account.contact.resendWait"
            onResend={() =>
              startResend(async () => {
                const result = await resendContactCode();
                if (result.ok) {
                  setStep(result.data);
                  if (result.message) toast.success(result.message);
                } else codeForm.showFailure(result.error);
              })
            }
          />
          {cancel}
        </form>
      ) : null}

      {step.stage === "new-value" ? (
        <form
          noValidate
          className="flex flex-col gap-6"
          onChange={newForm.handleChange}
          onSubmit={newForm.submit((values) => sendNewContactCode(values), (result) => setStep(result.data))}
        >
          <p className="text-body text-fg">
            {t(isEmail ? "account.contact.newIntroEmail" : "account.contact.newIntroMobile")}
          </p>
          {isEmail ? (
            <TextField
              name="email"
              type="email"
              label={t("account.contact.newEmail")}
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              dir="ltr"
              autoFocus
              error={newForm.fieldError("email")}
            />
          ) : (
            <MobileFields
              label={t("account.contact.newMobile")}
              dialError={newForm.fieldError("dial")}
              mobileError={newForm.fieldError("mobile")}
              autoFocus
            />
          )}
          <FormProblem problem={newForm.problem} onRetry={newForm.retry} retrying={newForm.pending} />
          <Button type="submit" size="lg" icon={Send} flipIconInRtl fullWidth busy={newForm.pending}>
            {t("account.contact.sendToNew")}
          </Button>
          {cancel}
        </form>
      ) : null}
    </Section>
  );
}
