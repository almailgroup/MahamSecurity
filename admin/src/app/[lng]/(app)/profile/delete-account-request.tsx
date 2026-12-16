"use client";

import { Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionError } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";
import { requestAccountDeletion } from "@/server/actions/profile";

/**
 * A sub admin asks the platform owner to delete their account. Strong confirmation: the dialog
 * only sends after the word DELETE (or the Arabic word shown) is typed.
 */
export function DeleteAccountRequest() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const word = t("account.deletion.word");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [wordError, setWordError] = useState<string | undefined>();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, start] = useTransition();
  const wordInput = useRef<HTMLInputElement>(null);

  const close = () => {
    setOpen(false);
    setTyped("");
    setReason("");
    setWordError(undefined);
    setProblem(null);
  };

  const confirm = () => {
    const matches = typed.trim().toLocaleUpperCase() === word.toLocaleUpperCase() || typed.trim().toUpperCase() === "DELETE";
    if (!matches) {
      setWordError(t("account.deletion.wordMismatch", { word }));
      wordInput.current?.focus();
      return;
    }
    start(async () => {
      const result = await requestAccountDeletion({ word: typed, reason });
      if (result.ok) {
        close();
        toast.success(result.message ?? t("account.deletion.sent"));
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else if (result.error.kind === "fields") setWordError(Object.values(result.error.fields)[0]);
      else setProblem(result.error);
    });
  };

  return (
    <>
      <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
        <Button variant="danger" size="md" icon={Trash2} onClick={() => setOpen(true)}>
          {t("account.deletion.button")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title={t("account.deletion.dialogTitle")}
        confirmLabel={t("account.deletion.confirm")}
        cancelLabel={t("account.deletion.keep")}
        busy={pending}
        onCancel={close}
        onConfirm={confirm}
        message={
          <div className="flex flex-col gap-4 text-start">
            <p>{t("account.deletion.dialogMessage", { word })}</p>
            <TextField
              ref={wordInput}
              name="word"
              label={t("account.deletion.typeLabel", { word })}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                setWordError(undefined);
              }}
              autoComplete="off"
              spellCheck={false}
              error={wordError}
            />
            <TextArea
              name="reason"
              label={t("account.deletion.reason")}
              optional
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            {problem ? <Notice kind="error">{errorText(problem, t)}</Notice> : null}
          </div>
        }
      />
    </>
  );
}
