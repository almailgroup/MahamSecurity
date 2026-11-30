"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { AlertTriangle, Loader } from "lucide-react";

interface Props {
  open: boolean;
  close: () => void;
  onConfirm: () => Promise<void>;
  t: (key: string, options?: Record<string, string>) => string;
}

const CONFIRM_WORD = "DELETE";

const DeleteAccountConfirmModal: FC<Props> = ({ open, close, onConfirm, t }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const handleClose = () => {
    if (btnLoading) return;
    close();
    setConfirmText("");
    setBtnLoading(false);
  };

  useEffect(() => {
    if (!open) {
      setConfirmText("");
      setBtnLoading(false);
    }
  }, [open]);

  useHeadlessDialogEscapeClose(open, handleClose);

  const canConfirm = confirmText === CONFIRM_WORD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm || btnLoading) return;
    setBtnLoading(true);
    try {
      await onConfirm();
    } finally {
      setBtnLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) handleClose();
      }}
    >
      <DialogContent className="max-w-md rounded-xl shadow-2xl border border-border bg-background">
        <DialogHeader className="border-b border-border pb-4">
          <DialogTitle className="flex items-center gap-3 text-lg font-bold text-foreground">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-500">
              <AlertTriangle className="h-4 w-4" />
            </span>
            {t("general_module.delete_acoount") || "Delete Account"}
          </DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="px-6 pt-5 pb-4 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("general_module.account_delete_request_confirm_message") ||
                  "Are you sure you want to request account deletion? This will be sent for approval."}
              </p>
              <div>
                <label
                  htmlFor="deleteAccountConfirmText"
                  className="mb-1.5 block text-sm font-medium text-foreground"
                >
                  {t("general_module.account_delete_type_delete_label") ||
                    'Type "DELETE" to confirm your action'}
                </label>
                <Input
                  id="deleteAccountConfirmText"
                  value={confirmText}
                  onChange={(e) => {
                    const next = e.target.value
                      .replace(/[^a-zA-Z]/g, "")
                      .toUpperCase();
                    setConfirmText(next);
                  }}
                  placeholder={CONFIRM_WORD}
                  autoComplete="off"
                  autoFocus
                  inputMode="text"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={btnLoading}
                  className="font-medium tracking-wide uppercase"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={btnLoading}
              >
                {t("common.cancel") || "Cancel"}
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={!canConfirm || btnLoading}
              >
                {btnLoading ? (
                  <Loader className="h-4 w-4 animate-spin" />
                ) : (
                  t("general_module.delete_acoount") || "Delete Account"
                )}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteAccountConfirmModal;
