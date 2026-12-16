"use client";

import { Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { deleteRole, setRoleActive } from "@/server/actions/roles";

export type RoleTarget = {
  id: string;
  name: string;
  active: boolean;
  /** Everyone with the role (null when the list of sub admins could not be read). */
  people: number | null;
  /** Those of them whose account is on: they are the ones signed out. */
  activePeople: number | null;
};

/**
 * Turning a role off (asks first: it signs its people out) or on, and deleting it (asks first;
 * says why not when people still have the role, which the server refuses).
 */
export function useRoleActions(onDeleted?: () => void) {
  const { t } = useI18n();
  const action = useTeamAction();
  const toast = useToast();
  const [asking, setAsking] = useState<{ kind: "off" | "delete"; role: RoleTarget } | null>(null);

  const turnOn = (role: RoleTarget) => action.run(`toggle-${role.id}`, () => setRoleActive({ id: role.id, active: true }));
  const askOff = (role: RoleTarget) => setAsking({ kind: "off", role });
  // The server refuses while people have the role: say so at once instead of asking first.
  const askDelete = (role: RoleTarget) =>
    role.people ? toast.error(t("roles.delete.inUse", { count: role.people })) : setAsking({ kind: "delete", role });

  const role = asking?.role;
  const dialogs: ReactNode = (
    <>
      <ConfirmDialog
        open={asking?.kind === "off"}
        title={t("roles.toggle.offTitle", { name: role?.name ?? "" })}
        message={
          role?.activePeople === null || role?.activePeople === undefined
            ? t("roles.toggle.offMessageUnknown")
            : role.activePeople === 0
              ? t("roles.form.nobody")
              : t("roles.toggle.offMessage", { count: role.activePeople })
        }
        confirmLabel={t("roles.toggle.offConfirm")}
        cancelLabel={t("roles.toggle.offCancel")}
        busy={action.busy !== null}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          role && action.run(`toggle-${role.id}`, () => setRoleActive({ id: role.id, active: false }), () => setAsking(null))
        }
      />
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title={t("roles.delete.title", { name: role?.name ?? "" })}
        message={t("roles.delete.message")}
        confirmLabel={t("roles.delete.confirm")}
        cancelLabel={t("roles.delete.cancel")}
        busy={action.busy !== null}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          role &&
          action.run(
            `delete-${role.id}`,
            () => deleteRole({ id: role.id, name: role.name }),
            () => {
              setAsking(null);
              onDeleted?.();
            },
            () => setAsking(null),
          )
        }
      />
    </>
  );

  return { turnOn, askOff, askDelete, dialogs, busy: action.busy };
}

function ManageRow({ help, children }: { help: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-prose text-body text-fg-muted">{help}</p>
      <div className="flex-none [&>*]:w-full sm:[&>*]:w-auto">{children}</div>
    </div>
  );
}

/** The edit page's "Turn off or delete" section. */
export function RoleManage({
  role,
  canToggle,
  canDelete,
  listHref,
}: {
  role: RoleTarget;
  canToggle: boolean;
  canDelete: boolean;
  listHref: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const actions = useRoleActions(() => router.push(listHref));
  if (!canToggle && !canDelete) return null;
  return (
    <Section title={t("roles.manage.title")}>
      <div className="flex flex-col gap-4">
        {canToggle ? (
          <ManageRow help={role.active ? t("roles.manage.offHelp") : t("roles.manage.onHelp")}>
            {role.active ? (
              <Button variant="secondary" size="lg" icon={Power} onClick={() => actions.askOff(role)}>
                {t("roles.toggle.offConfirm")}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={Power} busy={actions.busy === `toggle-${role.id}`} onClick={() => actions.turnOn(role)}>
                {t("roles.form.turnOnFirst")}
              </Button>
            )}
          </ManageRow>
        ) : null}
        {canDelete ? (
          <ManageRow help={t("roles.manage.deleteHelp")}>
            <Button variant="danger" size="lg" icon={Trash2} onClick={() => actions.askDelete(role)}>
              {t("roles.delete.action")}
            </Button>
          </ManageRow>
        ) : null}
      </div>
      {actions.dialogs}
    </Section>
  );
}
