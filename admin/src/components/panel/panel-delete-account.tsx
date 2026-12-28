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

const same = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();

/**
 * "Delete my account" in My account (people inventory §1.10): a request, sent only after the person
 * types their own name. The server checks the name again.
 */
export function PanelDeleteAccount({ name }: { name: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const close = () => {
    setOpen(false);
    setTyped("");
    setReason("");
    setNameError(undefined);
    setProblem(null);
  };

  const confirm = () => {
    if (same(typed) !== same(name)) {
      setNameError(t("panel.account.delete.mismatch", { name }));
      input.current?.focus();
      return;
    }
    start(async () => {
      const result = await requestAccountDeletion({ word: typed, reason });
      if (result.ok) {
        close();
        toast.success(result.message ?? t("panel.account.delete.sent"));
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else if (result.error.kind === "fields") setNameError(Object.values(result.error.fields)[0]);
      else setProblem(result.error);
    });
  };

  return (
    <>
      <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
        <Button variant="danger" size="md" icon={Trash2} onClick={() => setOpen(true)}>
          {t("panel.account.delete.button")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title={t("panel.account.delete.dialogTitle", { name })}
        confirmLabel={t("panel.account.delete.confirm")}
        cancelLabel={t("panel.account.delete.keep")}
        busy={pending}
        onCancel={close}
        onConfirm={confirm}
        message={
          <div className="flex flex-col gap-4 text-start">
            <p>{t("panel.account.delete.whatHappens")}</p>
            <TextField
              ref={input}
              name="confirm-name"
              label={t("panel.account.delete.typeLabel")}
              help={t("panel.account.delete.typeHelp", { name })}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                setNameError(undefined);
              }}
              autoComplete="off"
              spellCheck={false}
              error={nameError}
            />
            <TextArea
              name="reason"
              label={t("panel.account.delete.reason")}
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
