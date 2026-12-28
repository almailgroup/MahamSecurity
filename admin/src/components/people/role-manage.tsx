"use client";

import { Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { useI18n } from "@/i18n/client";
import { deleteCompanyRole, setCompanyRoleActive } from "@/server/actions/people-staff";

import { ManageRow } from "./person-manage";

/** Turn a company role on or off, or delete it. Never shown for the signed-in person's own role. */
export function RoleManage({
  role,
  listHref,
  can,
  people,
}: {
  role: { id: string; name: string; active: boolean };
  listHref: string;
  can: { toggle: boolean; delete: boolean };
  /** Staff with this role, when known. */
  people: number | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useTeamAction();
  const [asking, setAsking] = useState<"on" | "off" | "delete" | null>(null);
  const name = role.name;
  if (!can.toggle && !can.delete) return null;
  const toggle = (active: boolean) =>
    action.run("toggle", () => setCompanyRoleActive({ id: role.id, active }), () => {
      setAsking(null);
      router.refresh();
    });
  return (
    <Section title={t("companyPeople.roles.manageTitle")}>
      <div className="flex flex-col gap-4">
        {can.toggle ? (
          <ManageRow help={role.active ? t("companyPeople.roles.onHelp") : t("companyPeople.roles.offHelp")}>
            <Button variant={role.active ? "secondary" : "primary"} size="lg" icon={Power} onClick={() => setAsking(role.active ? "off" : "on")}>
              {role.active ? t("companyPeople.turnOff") : t("companyPeople.turnOn")}
            </Button>
          </ManageRow>
        ) : null}
        {can.delete ? (
          <ManageRow help={people ? t("companyPeople.roles.deleteInUse", { count: people }) : t("companyPeople.roles.deleteHelp")}>
            <Button variant="danger" size="lg" icon={Trash2} onClick={() => setAsking("delete")}>
              {t("companyPeople.roles.delete")}
            </Button>
          </ManageRow>
        ) : null}
      </div>
      {/* The server signs out everyone with the role when it is turned off or on, so both ask first. */}
      <ConfirmDialog
        open={asking === "off" || asking === "on"}
        title={asking === "on" ? t("companyPeople.roles.onTitle", { name }) : t("companyPeople.confirmOff.title", { name })}
        message={asking === "on" ? t("companyPeople.roles.onMessage") : t("companyPeople.roles.offMessage")}
        confirmLabel={asking === "on" ? t("companyPeople.turnOn") : t("companyPeople.turnOff")}
        cancelLabel={t("companyPeople.confirmOff.keep")}
        busy={action.busy === "toggle"}
        onCancel={() => setAsking(null)}
        onConfirm={() => toggle(asking === "on")}
      />
      <ConfirmDialog
        open={asking === "delete"}
        title={t("companyPeople.confirmDelete.title", { name })}
        message={t("companyPeople.roles.deleteMessage")}
        confirmLabel={t("companyPeople.roles.delete")}
        cancelLabel={t("companyPeople.confirmDelete.keep")}
        busy={action.busy === "delete"}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          action.run("delete", () => deleteCompanyRole({ id: role.id }), () => {
            setAsking(null);
            router.push(listHref);
          })
        }
      />
    </Section>
  );
}
