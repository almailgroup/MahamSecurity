"use client";

import { KeyRound, ShieldCheck, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { codeSchema } from "@/app/[lng]/(auth)/login/login-schema";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { errorText, type ActionError } from "@/lib/action-result";
import { newPasswordSchema } from "@/lib/password-schema";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { changeUserPassword, getMyTwoStepStatus, verifyMyCode } from "@/server/actions/account";

import { CodeInput } from "./code-input";
import { FormProblem } from "./form-problem";
import { NewPasswordFields } from "./new-password-fields";

type Step = "checking" | "needs2fa" | "code" | "password" | "failed";

/**
 * "Change this person's password", shared by the company and sub admin screens (inventory Fact 13).
 * 1. Your own two-step sign-in must be on; if it is off, one sentence and a button to set it up.
 * 2. The 6-digit code from your authenticator app (checked by the server).
 * 3. The new password twice, with the live rules checklist. The person is signed out everywhere.
 *
 *   <ChangeUserPasswordDialog userId={id} userName={name} open={open} onClose={() => setOpen(false)} />
 */
export function ChangeUserPasswordDialog({
  userId,
  userName,
  open,
  onClose,
  twoStepPath = "/profile/two-step",
}: {
  userId: string;
  userName: string;
  open: boolean;
  onClose: () => void;
  /** Where your own two-step sign-in is set up (the Company and Site panels have their own page). */
  twoStepPath?: `/${string}`;
}) {
  const { t, locale } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [step, setStep] = useState<Step>("checking");
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [checking, startCheck] = useTransition();

  const check = () =>
    startCheck(async () => {
      setProblem(null);
      setStep("checking");
      const result = await getMyTwoStepStatus();
      if (result.ok) setStep(result.data.on ? "code" : "needs2fa");
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else {
        setProblem(result.error);
        setStep("failed");
      }
    });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      check();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
    }
    // `check` only reads stable values; the dialog checks again each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="pt-2 text-heading font-semibold text-fg">
            {t("userPassword.title", { name: userName })}
          </h2>
          <IconButton icon={X} label={t("common.close")} onClick={onClose} />
        </div>
        {open ? (
          <DialogBody
            key={step === "password" ? "password" : "other"}
            step={step}
            problem={problem}
            checking={checking}
            onRetry={check}
            userId={userId}
            userName={userName}
            onVerified={() => setStep("password")}
            onNeedCode={() => setStep("code")}
            onClose={onClose}
            twoStepPath={twoStepPath}
          />
        ) : null}
      </div>
    </dialog>
  );
}

function DialogBody({
  step,
  problem,
  checking,
  onRetry,
  userId,
  userName,
  onVerified,
  onNeedCode,
  onClose,
  twoStepPath,
}: {
  step: Step;
  problem: ActionError | null;
  checking: boolean;
  onRetry: () => void;
  userId: string;
  userName: string;
  onVerified: () => void;
  onNeedCode: () => void;
  onClose: () => void;
  twoStepPath: `/${string}`;
}) {
  const { t, locale } = useI18n();
  if (step === "checking") {
    return (
      <p role="status" className="text-body text-fg-muted">
        {t("userPassword.checking")}
      </p>
    );
  }
  if (step === "failed") {
    return <FormProblem problem={problem} onRetry={onRetry} retrying={checking} />;
  }
  if (step === "needs2fa") {
    return (
      <div className="flex flex-col gap-5">
        <Notice kind="info">{t("userPassword.needs2fa")}</Notice>
        <div className="flex flex-col gap-3">
          {/* Cancel first, like the other steps of this dialog. */}
          <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <ButtonLink href={localizePath(locale, twoStepPath)} size="lg" icon={ShieldCheck} fullWidth>
            {t("userPassword.setUp2fa")}
          </ButtonLink>
        </div>
      </div>
    );
  }
  if (step === "code") return <CodeStep onVerified={onVerified} onClose={onClose} />;
  return <PasswordStep userId={userId} userName={userName} onNeedCode={onNeedCode} onClose={onClose} />;
}

function CodeStep({ onVerified, onClose }: { onVerified: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const form = useServerForm(codeSchema(6));
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-5"
      onChange={form.handleChange}
      onSubmit={form.submit((values) => verifyMyCode(values), () => onVerified())}
    >
      <p className="text-label font-semibold text-fg-muted">{t("userPassword.step", { step: 1 })}</p>
      <p className="text-body text-fg">{t("userPassword.codeIntro")}</p>
      <CodeInput
        length={6}
        label={t("userPassword.codeLabel")}
        error={form.fieldError("code")}
        autoFocus
        disabled={form.pending}
        onComplete={() => requestAnimationFrame(() => formRef.current?.requestSubmit())}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex flex-col gap-3">
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" size="lg" icon={ShieldCheck} fullWidth busy={form.pending}>
          {t("userPassword.continue")}
        </Button>
      </div>
    </form>
  );
}

function PasswordStep({
  userId,
  userName,
  onNeedCode,
  onClose,
}: {
  userId: string;
  userName: string;
  onNeedCode: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(newPasswordSchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onChange={form.handleChange}
      onSubmit={form.submit(
        async (values) => {
          const result = await changeUserPassword({ ...values, userId });
          if (!result.ok && result.needCode) {
            toast.info(errorText(result.error, t));
            onNeedCode();
            return undefined;
          }
          return result;
        },
        () => {
          toast.success(t("userPassword.done", { name: userName }));
          onClose();
        },
      )}
    >
      <p className="text-label font-semibold text-fg-muted">{t("userPassword.step", { step: 2 })}</p>
      <NewPasswordFields
        autoFocus
        error={form.fieldError("newPassword")}
        confirmError={form.fieldError("confirmPassword")}
      />
      <Notice kind="info">{t("userPassword.note", { name: userName })}</Notice>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex flex-col gap-3">
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" size="lg" icon={KeyRound} fullWidth busy={form.pending}>
          {t("userPassword.save")}
        </Button>
      </div>
    </form>
  );
}
