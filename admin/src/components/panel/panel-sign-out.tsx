"use client";

import { LogOut } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/i18n/client";
import { signOut } from "@/server/actions/auth";

/** Sign out from My account, after one question (safe choice first). */
export function PanelSignOut() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
        <Button variant="secondary" size="md" icon={LogOut} flipIconInRtl onClick={() => setOpen(true)}>
          {t("shell.signOut")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title={t("panel.signOutTitle")}
        message={t("shell.signOutMessage")}
        confirmLabel={t("shell.signOut")}
        cancelLabel={t("shell.stay")}
        busy={pending}
        onCancel={() => setOpen(false)}
        onConfirm={() =>
          start(async () => {
            await signOut();
          })
        }
      />
    </>
  );
}
