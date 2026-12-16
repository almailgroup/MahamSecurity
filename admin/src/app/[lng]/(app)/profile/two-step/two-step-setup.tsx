"use client";

import { Copy, ShieldCheck, ShieldOff } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { CodeInput } from "@/components/account/code-input";
import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionError } from "@/lib/action-result";
import { codeSchema } from "@/app/[lng]/(auth)/login/login-schema";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { setTwoStep, startTwoStepSetup } from "@/server/actions/security";

type Setup = { qr: string; secret: string };

export function TwoStepSetup({ on: initiallyOn }: { on: boolean }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [on, setOn] = useState(initiallyOn);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [starting, startSetup] = useTransition();

  const begin = () =>
    startSetup(async () => {
      setProblem(null);
      const result = await startTwoStepSetup();
      if (result.ok) setSetup(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setProblem(result.error);
    });

  return (
    <div className="flex max-w-form flex-col gap-6">
      <Section title={t("account.twoStep.explainTitle")}>
        <p className="text-body text-fg">{t("account.twoStep.explain")}</p>
        <div className="flex items-start gap-3 rounded-control bg-surface-muted px-4 py-3">
          <span className="flex min-h-7 flex-none items-center">
            {on ? (
              <ShieldCheck aria-hidden="true" className="size-6 text-fg" strokeWidth={2.25} />
            ) : (
              <ShieldOff aria-hidden="true" className="size-6 text-fg" strokeWidth={2.25} />
            )}
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-body font-semibold text-fg">{on ? t("account.twoStep.on") : t("account.twoStep.off")}</p>
            <p className="text-label text-fg-muted">{on ? t("account.twoStep.onHelp") : t("account.twoStep.offHelp")}</p>
          </div>
        </div>
        {!on && !setup ? (
          <>
            <FormProblem problem={problem} onRetry={begin} retrying={starting} />
            <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
              <Button size="lg" icon={ShieldCheck} onClick={begin} busy={starting}>
                {t("account.twoStep.start")}
              </Button>
            </div>
          </>
        ) : null}
        {on ? <TurnOff onDone={() => setOn(false)} /> : null}
      </Section>

      {!on && setup ? (
        <TurnOn
          setup={setup}
          onDone={(message) => {
            setOn(true);
            setSetup(null);
            toast.success(message ?? t("account.twoStep.turnedOn"));
          }}
        />
      ) : null}
    </div>
  );
}

function TurnOn({ setup, onDone }: { setup: Setup; onDone: (message?: string) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(codeSchema(6));
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Section title={t("account.twoStep.start")}>
      {/* One form around the steps, so the main button can use the card's full width on phones. */}
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onChange={form.handleChange}
        onSubmit={form.submit(
          (values) => setTwoStep({ code: values.code, turnOn: true }),
          (result) => onDone(result.message),
        )}
      >
        <ol className="flex list-none flex-col gap-6">
          <li className="flex gap-3">
            <StepNumber n={1} />
            <p className="text-body text-fg">{t("account.twoStep.stepInstall")}</p>
          </li>
          <li className="flex gap-3">
            <StepNumber n={2} />
            <div className="flex min-w-0 flex-col gap-4">
              <p className="text-body text-fg">{t("account.twoStep.stepScan")}</p>
              {/* The backend sends the QR code as a data URL; it is drawn on white so phones can read it in dark mode. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={setup.qr}
                alt={t("account.twoStep.qrAlt")}
                width={200}
                height={200}
                className="size-[200px] rounded-control border border-outline bg-logo-bg p-2"
              />
              <p className="text-label text-fg-muted">{t("account.twoStep.keyLabel")}</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <code dir="ltr" className="break-all rounded-control bg-surface-muted px-4 py-3 font-mono text-body text-fg">
                  {setup.secret}
                </code>
                <Button
                  variant="secondary"
                  size="md"
                  icon={Copy}
                  className="w-full flex-none sm:w-auto"
                  onClick={() =>
                    void navigator.clipboard
                      ?.writeText(setup.secret)
                      .then(() => toast.success(t("account.twoStep.copied")))
                      .catch(() => undefined)
                  }
                >
                  {t("account.twoStep.copy")}
                </Button>
              </div>
            </div>
          </li>
          <li className="flex gap-3">
            <StepNumber n={3} />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <p className="text-body text-fg">{t("account.twoStep.stepCode")}</p>
              <CodeInput
                length={6}
                label={t("account.twoStep.codeLabel")}
                error={form.fieldError("code")}
                disabled={form.pending}
                onComplete={() => requestAnimationFrame(() => formRef.current?.requestSubmit())}
              />
            </div>
          </li>
        </ol>
        <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
        <Button type="submit" size="lg" icon={ShieldCheck} fullWidth busy={form.pending}>
          {t("account.twoStep.turnOn")}
        </Button>
      </form>
    </Section>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 flex-none items-center justify-center rounded-pill bg-brand text-label font-bold text-on-brand"
    >
      {n}
    </span>
  );
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, start] = useTransition();
  const close = () => {
    setOpen(false);
    setCode("");
    setCodeError(undefined);
    setProblem(null);
  };
  const confirm = (value = code) => {
    if (!/^\d{6}$/.test(value)) return setCodeError(t("auth.errors.code6"));
    start(async () => {
      const result = await setTwoStep({ code: value, turnOn: false });
      if (result.ok) {
        close();
        onDone();
        toast.success(result.message ?? t("account.twoStep.turnedOff"));
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else if (result.error.kind === "fields") setCodeError(Object.values(result.error.fields)[0]);
      else setProblem(result.error);
    });
  };
  return (
    <>
      <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
        <Button variant="danger" size="md" icon={ShieldOff} onClick={() => setOpen(true)}>
          {t("account.twoStep.turnOff")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title={t("account.twoStep.turnOffTitle")}
        confirmLabel={t("account.twoStep.turnOff")}
        cancelLabel={t("account.twoStep.keepOn")}
        busy={pending}
        onCancel={close}
        onConfirm={() => confirm()}
        message={
          <div className="flex flex-col gap-4 text-start">
            <p>{t("account.twoStep.turnOffMessage")}</p>
            <CodeInputControlled
              value={code}
              onChange={(value) => {
                setCode(value);
                setCodeError(undefined);
              }}
              error={codeError}
            />
            {problem ? <Notice kind="error">{errorText(problem, t)}</Notice> : null}
          </div>
        }
      />
    </>
  );
}

/** The dialog keeps the code itself, so it can send it from its own button. */
function CodeInputControlled({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const { t } = useI18n();
  return (
    <CodeInput length={6} label={t("account.twoStep.codeLabel")} error={error} value={value} onValueChange={onChange} />
  );
}
