"use client";

import { CircleX, UserPlus } from "lucide-react";
import { useState } from "react";

import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/i18n/client";
import type { Ticket } from "@/lib/support/tickets";
import { closeTicket } from "@/server/actions/support";

import { AssignDialog } from "../assign-dialog";
import { isolate } from "@/lib/comms/bidi";

/** Give to a team and Close, when the server would accept them from this person. */
export function TicketActions({
  ticket,
  canAssign,
  canClose,
}: {
  ticket: Ticket;
  canAssign: boolean;
  canClose: boolean;
}) {
  const { t, locale } = useI18n();
  const action = useTeamAction();
  const [dialog, setDialog] = useState<"assign" | "close" | null>(null);
  if (!canAssign && !canClose) return null;
  const subject = ticket.subject || t("support.thisTicket");
  return (
    <div className="mt-6 border-t border-outline pt-6">
      <ButtonRow stack="always">
        {canAssign ? (
          <Button variant="secondary" size="md" icon={UserPlus} onClick={() => setDialog("assign")}>
            {t("support.assign.button")}
          </Button>
        ) : null}
        {canClose ? (
          <Button variant="danger" size="md" icon={CircleX} onClick={() => setDialog("close")}>
            {t("support.close.button")}
          </Button>
        ) : null}
      </ButtonRow>
      <AssignDialog ticket={dialog === "assign" ? ticket : null} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === "close"}
        title={t("support.close.title", { subject: isolate(subject, locale) })}
        message={t("support.close.message")}
        confirmLabel={t("support.close.confirm")}
        cancelLabel={t("support.close.cancel")}
        busy={action.busy !== null}
        onCancel={() => setDialog(null)}
        onConfirm={() => action.run(ticket.id, () => closeTicket({ ticketId: ticket.id, subject: ticket.subject }), () => setDialog(null), () => setDialog(null))}
      />
    </div>
  );
}
