"use client";

import { ArrowLeft, ArrowRight, LogIn, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CodeInput } from "@/components/account/code-input";
import { FormProblem } from "@/components/account/form-problem";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/fields";
import { IdentityField } from "@/components/welcome/identity-field";
import { StoreButtons } from "@/components/welcome/store-buttons";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useServerForm } from "@/lib/use-server-form";
import { cancelCodeStep, signIn, signInWithCode, type Handoff } from "@/server/actions/auth";

import { codeSchema, identityLoginSchema } from "./login-schema";

type Step = { name: "credentials" } | { name: "code" } | { name: "app" } | { name: "handoff"; handoff: Handoff };

/**
 * The one sign-in for every panel: email or mobile number and password; then, when the account uses
 * two-step sign-in, the 6-digit code. The server's account type decides where the person goes; on
 * the welcome address the session is handed to the panel's own address. Guards and site supervisors
 * are told to use the Maham app.
 */
export function LoginForm({
  next,
  startWithCode,
  appStoreUrl,
}: {
  next: string | null;
  startWithCode: boolean;
  appStoreUrl: string | null;
}) {
  const [step, setStep] = useState<Step>(startWithCode ? { name: "code" } : { name: "credentials" });
  const [restartMessage, setRestartMessage] = useState<string | null>(null);
  const finished = (result: { step: string; handoff?: Handoff }) => {
    if (result.step === "app") setStep({ name: "app" });
    else if (result.step === "handoff" && result.handoff) setStep({ name: "handoff", handoff: result.handoff });
    else if (result.step === "code") {
      setRestartMessage(null);
      setStep({ name: "code" });
    }
  };

  if (step.name === "handoff") return <HandoffStep handoff={step.handoff} />;
  if (step.name === "app") return <AppStep appStoreUrl={appStoreUrl} onBack={() => setStep({ name: "credentials" })} />;
  if (step.name === "code") {
    return (
      <CodeStep
        onDone={finished}
        onBack={(message) => {
          setRestartMessage(message);
          setStep({ name: "credentials" });
        }}
      />
    );
  }
  return <CredentialsStep next={next} notice={restartMessage} onDone={finished} />;
}

function CredentialsStep({
  next,
  notice,
  onDone,
}: {
  next: string | null;
  notice: string | null;
  onDone: (result: { step: string; handoff?: Handoff }) => void;
}) {
  const { t, locale } = useI18n();
  const form = useServerForm(identityLoginSchema);

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => signIn({ ...values, next }),
        (result) => onDone(result),
      )}
    >
      <FormProblem problem={notice ? { kind: "message", message: notice } : null} />
      <IdentityField error={form.fieldError("identity")} dialError={form.fieldError("dial")} />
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

function CodeStep({
  onBack,
  onDone,
}: {
  onBack: (message: string | null) => void;
  onDone: (result: { step: string; handoff?: Handoff }) => void;
}) {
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
      onSubmit={form.submit(
        async (values) => {
          const result = await signInWithCode(values);
          if (result && !result.ok && result.restart) {
            onBack(result.error.kind === "message" ? result.error.message : null);
            return undefined;
          }
          return result;
        },
        (result) => onDone(result),
      )}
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

/** Guards (5) and site supervisors (8): no session here, only the way to the app. */
function AppStep({ appStoreUrl, onBack }: { appStoreUrl: string | null; onBack: () => void }) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-heading font-semibold text-fg outline-none">
          <Smartphone aria-hidden="true" className="size-6 flex-none" strokeWidth={2.25} />
          {t("welcome.useApp.heading")}
        </h2>
        <p className="text-body text-fg">{t("welcome.useApp.body")}</p>
      </div>
      <StoreButtons appStoreUrl={appStoreUrl} />
      <Button variant="secondary" size="lg" icon={ArrowLeft} flipIconInRtl fullWidth onClick={onBack}>
        {t("welcome.useApp.back")}
      </Button>
    </div>
  );
}

/**
 * The handoff: a form that posts the sealed one-minute pass to the panel's own address and sends
 * itself. The Continue button is there when scripts are slow or blocked. The pass is never put in
 * the address bar.
 */
function HandoffStep({ handoff }: { handoff: Handoff }) {
  const { t, locale } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.submit();
  }, []);
  return (
    <form ref={formRef} method="post" action={handoff.action} className="flex flex-col gap-6">
      <input type="hidden" name="pass" value={handoff.pass} />
      <input type="hidden" name="lang" value={locale} />
      <div className="flex flex-col gap-2" role="status">
        <h2 className="text-heading font-semibold text-fg">{t("welcome.handoff.heading")}</h2>
        <p className="text-body text-fg-muted">{t("welcome.handoff.body")}</p>
      </div>
      <Button type="submit" size="lg" icon={ArrowRight} iconPosition="end" flipIconInRtl fullWidth>
        {t("welcome.handoff.continue")}
      </Button>
    </form>
  );
}
