"use client";

import { Repeat2 } from "lucide-react";
import { useState } from "react";

import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/i18n/client";
import { resendNotification } from "@/server/actions/sends";

/** "Send again" on a sent notification: asks first, then sends it as a new notification. */
export function ResendButton({ id, name, people }: { id: string; name: string; people: number }) {
  const { t } = useI18n();
  const action = useAreaAction();
  const [asking, setAsking] = useState(false);
  return (
    <div>
      <Button variant="secondary" size="md" icon={Repeat2} onClick={() => setAsking(true)}>
        {t("sends.list.again")}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t("sends.notification.againTitle", { name })}
        message={`${t("sends.notification.againPeople", { count: people })} ${t("sends.notification.againMessage")}`}
        confirmLabel={t("sends.notification.againConfirm")}
        cancelLabel={t("sends.notification.againCancel")}
        busy={action.pending}
        onCancel={() => setAsking(false)}
        onConfirm={() => action.run(() => resendNotification({ id }), () => setAsking(false))}
      />
    </div>
  );
}
