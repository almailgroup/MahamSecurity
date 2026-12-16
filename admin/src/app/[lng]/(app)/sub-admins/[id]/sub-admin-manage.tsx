"use client";

import { KeyRound, Pencil, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { ChangeUserPasswordDialog } from "@/components/account/ChangeUserPasswordDialog";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { useI18n } from "@/i18n/client";
import { deleteSubAdmin, setSubAdminActive } from "@/server/actions/sub-admins";

function ManageRow({ help, children }: { help: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-prose text-body text-fg-muted">{help}</p>
      <div className="flex-none [&>*]:w-full sm:[&>*]:w-auto">{children}</div>
    </div>
  );
}

/** What can be done with one sub admin. Every button here is allowed for the signed-in person. */
export function SubAdminManage({
  person,
  editHref,
  listHref,
  canToggle,
  canPassword,
  canDelete,
}: {
  person: { id: string; name: string; email: string; active: boolean };
  editHref: string | null;
  listHref: string;
  canToggle: boolean;
  canPassword: boolean;
  canDelete: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useTeamAction();
  const [asking, setAsking] = useState<"off" | "delete" | null>(null);
  const [password, setPassword] = useState(false);
  const name = person.name;

  if (!editHref && !canToggle && !canPassword && !canDelete) return null;

  const toggle = (active: boolean) =>
    action.run("toggle", () => setSubAdminActive({ id: person.id, email: person.email, active }), () => setAsking(null));

  return (
    <Section title={t("subAdmins.details.manage")}>
      <div className="flex flex-col gap-4">
        {editHref ? (
          <ManageRow help={t("subAdmins.form.editDescription")}>
            <ButtonLink href={editHref} variant="secondary" size="lg" icon={Pencil}>
              {t("subAdmins.details.edit")}
            </ButtonLink>
          </ManageRow>
        ) : null}
        {canToggle ? (
          <ManageRow help={person.active ? t("subAdmins.details.onHelp", { name }) : t("subAdmins.details.offHelp", { name })}>
            {person.active ? (
              <Button variant="secondary" size="lg" icon={Power} onClick={() => setAsking("off")}>
                {t("subAdmins.details.turnOff")}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={Power} busy={action.busy === "toggle"} onClick={() => toggle(true)}>
                {t("subAdmins.details.turnOn")}
              </Button>
            )}
          </ManageRow>
        ) : null}
        {canPassword ? (
          <ManageRow help={t("subAdmins.details.passwordHelp", { name })}>
            <Button variant="secondary" size="lg" icon={KeyRound} onClick={() => setPassword(true)}>
              {t("subAdmins.details.changePassword")}
            </Button>
          </ManageRow>
        ) : null}
        {canDelete ? (
          <ManageRow help={t("subAdmins.details.deleteHelp")}>
            <Button variant="danger" size="lg" icon={Trash2} onClick={() => setAsking("delete")}>
              {t("subAdmins.details.delete")}
            </Button>
          </ManageRow>
        ) : null}
      </div>

      <ConfirmDialog
        open={asking === "off"}
        title={t("subAdmins.details.confirmOff.title", { name })}
        message={t("subAdmins.details.confirmOff.message", { name })}
        confirmLabel={t("subAdmins.details.confirmOff.confirm")}
        cancelLabel={t("subAdmins.details.confirmOff.cancel")}
        busy={action.busy === "toggle"}
        onCancel={() => setAsking(null)}
        onConfirm={() => toggle(false)}
      />
      <ConfirmDialog
        open={asking === "delete"}
        title={t("subAdmins.details.confirmDelete.title", { name })}
        message={t("subAdmins.details.confirmDelete.message", { name })}
        confirmLabel={t("subAdmins.details.confirmDelete.confirm")}
        cancelLabel={t("subAdmins.details.confirmDelete.cancel")}
        busy={action.busy === "delete"}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          action.run(
            "delete",
            () => deleteSubAdmin({ id: person.id, name }),
            () => {
              setAsking(null);
              router.push(listHref);
            },
          )
        }
      />
      {canPassword ? (
        <ChangeUserPasswordDialog userId={person.id} userName={name} open={password} onClose={() => setPassword(false)} />
      ) : null}
    </Section>
  );
}
