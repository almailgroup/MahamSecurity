"use client";

import { ArrowLeft, AtSign, LogIn, Smartphone } from "lucide-react";
import { useRef, useState } from "react";

import { CodeInput } from "@/components/account/code-input";
import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/fields";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useServerForm } from "@/lib/use-server-form";
import { cancelCodeStep, signIn, signInWithCode } from "@/server/actions/auth";

import { codeSchema, emailLoginSchema, mobileLoginSchema } from "./login-schema";

type Method = "email" | "mobile";

/**
 * Sign in with email or mobile and password. When the account uses two-step sign-in, the same
 * page asks for the 6-digit code from Google Authenticator.
 */
export function LoginForm({ next, startWithCode }: { next: string | null; startWithCode: boolean }) {
  const [step, setStep] = useState<"credentials" | "code">(startWithCode ? "code" : "credentials");
  const [restartMessage, setRestartMessage] = useState<string | null>(null);
  if (step === "code") {
    return (
      <CodeStep
        onBack={(message) => {
          setRestartMessage(message);
          setStep("credentials");
        }}
      />
    );
  }
  return (
    <CredentialsStep
      next={next}
      notice={restartMessage}
      onCode={() => {
        setRestartMessage(null);
        setStep("code");
      }}
    />
  );
}

function CredentialsStep({ next, notice, onCode }: { next: string | null; notice: string | null; onCode: () => void }) {
  const { t, locale } = useI18n();
  const [method, setMethod] = useState<Method>("email");
  const form = useServerForm(method === "email" ? emailLoginSchema : mobileLoginSchema);

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => signIn({ ...values, method, next }),
        () => onCode(),
      )}
    >
      <FormProblem problem={notice ? { kind: "message", message: notice } : null} />
      <SegmentedChoice
        name="method"
        legend={t("auth.signInWith")}
        value={method}
        onValueChange={(value) => {
          form.setProblem(null);
          setMethod(value as Method);
        }}
        options={[
          { value: "email", label: t("auth.useEmail"), icon: AtSign },
          { value: "mobile", label: t("auth.useMobile"), icon: Smartphone },
        ]}
      />
      {method === "email" ? (
        <TextField
          key="email"
          name="email"
          type="email"
          label={t("auth.email")}
          autoComplete="username"
          inputMode="email"
          spellCheck={false}
          dir="ltr"
          error={form.fieldError("email")}
        />
      ) : (
        <MobileFields
          key="mobile"
          label={t("auth.mobile")}
          dialError={form.fieldError("dial")}
          mobileError={form.fieldError("mobile")}
        />
      )}
      <PasswordField
        name="password"
        label={t("auth.password")}
        autoComplete="current-password"
        dir="ltr"
        error={form.fieldError("password")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <Button type="submit" size="lg" icon={LogIn} flipIconInRtl fullWidth busy={form.pending}>
        {t("auth.signIn")}
      </Button>
      <div className="flex justify-center">
        <ButtonLink href={localizePath(locale, "/forgot-password")} variant="ghost" size="md">
          {t("auth.forgotPassword")}
        </ButtonLink>
      </div>
    </form>
  );
}

function CodeStep({ onBack }: { onBack: (message: string | null) => void }) {
  const { t } = useI18n();
  const form = useServerForm(codeSchema(6));
  const formRef = useRef<HTMLFormElement>(null);
  const [leaving, setLeaving] = useState(false);

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit(async (values) => {
        const result = await signInWithCode(values);
        if (result && !result.ok && result.restart) {
          onBack(result.error.kind === "message" ? result.error.message : null);
          return undefined;
        }
        return result;
      })}
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-heading font-semibold text-fg">{t("auth.code.heading")}</h2>
        <p className="text-body text-fg-muted">{t("auth.code.intro")}</p>
      </div>
      <CodeInput
        length={6}
        label={t("auth.code.label")}
        help={t("auth.code.help")}
        error={form.fieldError("code")}
        autoFocus
        disabled={form.pending}
        onComplete={() => requestAnimationFrame(() => formRef.current?.requestSubmit())}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex flex-col gap-3">
        <Button type="submit" size="lg" icon={LogIn} flipIconInRtl fullWidth busy={form.pending}>
          {t("auth.code.submit")}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          icon={ArrowLeft}
          flipIconInRtl
          fullWidth
          busy={leaving}
          onClick={() => {
            setLeaving(true);
            void cancelCodeStep().finally(() => onBack(null));
          }}
        >
          {t("auth.code.back")}
        </Button>
      </div>
    </form>
  );
}
