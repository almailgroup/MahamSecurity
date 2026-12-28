"use client";

import { BellRing, CalendarCog, KeyRound, Pencil, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { ChangeUserPasswordDialog } from "@/components/account/ChangeUserPasswordDialog";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { useI18n } from "@/i18n/client";
import type { Choice } from "@/lib/people/person-details";
import type { PersonKind } from "@/lib/people/person-form";
import { deleteEmployee, deleteSupervisor, sendExpiryNotice, setEmployeeActive, setSupervisorActive } from "@/server/actions/people-employees";

import { LeavePolicyDialog } from "./leave-policy-dialog";

export function ManageRow({ help, children }: { help: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-prose text-body text-fg-muted">{help}</p>
      <div className="flex-none [&>*]:w-full sm:[&>*]:w-auto">{children}</div>
    </div>
  );
}

/**
 * What can be done with one employee or site supervisor. Only allowed buttons are passed in; the
 * Server Actions check the same rules again.
 */
export function PersonManage({
  kind,
  person,
  editHref,
  listHref,
  can,
  papersExpired,
  policies,
  currentPolicyId,
}: {
  kind: PersonKind;
  person: { id: string; name: string; email: string; active: boolean };
  editHref: string | null;
  listHref: string;
  can: { toggle: boolean; password: boolean; delete: boolean; expiryNotice: boolean; leavePolicy: boolean };
  papersExpired: boolean;
  /** Leave policies for employees, to change the employee's policy. */
  policies: Choice[];
  currentPolicyId: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useTeamAction();
  const [asking, setAsking] = useState<"off" | "delete" | null>(null);
  const [password, setPassword] = useState(false);
  const [changingPolicy, setChangingPolicy] = useState(false);
  const name = person.name;
  const words = kind === "employee" ? "employee" : "supervisor";

  if (!editHref && !can.toggle && !can.password && !can.delete && !(can.expiryNotice && papersExpired) && !can.leavePolicy) return null;

  const toggle = (active: boolean) =>
    action.run(
      "toggle",
      () =>
        (kind === "employee" ? setEmployeeActive : setSupervisorActive)({ id: person.id, search: person.email || person.name, active }),
      () => {
        setAsking(null);
        router.refresh();
      },
    );

  return (
    <Section title={t("companyPeople.manage.title")}>
      <div className="flex flex-col gap-4">
        {editHref ? (
          <ManageRow help={t(`companyPeople.manage.${words}.editHelp`)}>
            <ButtonLink href={editHref} variant="secondary" size="lg" icon={Pencil}>
              {t("companyPeople.edit")}
            </ButtonLink>
          </ManageRow>
        ) : null}
        {can.leavePolicy && policies.length > 0 ? (
          <ManageRow help={t("companyPeople.leave.changeHelp")}>
            <Button variant="secondary" size="lg" icon={CalendarCog} onClick={() => setChangingPolicy(true)}>
              {t("companyPeople.leave.change")}
            </Button>
          </ManageRow>
        ) : null}
        {can.expiryNotice && papersExpired ? (
          <ManageRow help={t("companyPeople.manage.expiryHelp", { name })}>
            <Button
              variant="secondary"
              size="lg"
              icon={BellRing}
              busy={action.busy === "notice"}
              onClick={() => action.run("notice", () => sendExpiryNotice({ id: person.id }))}
            >
              {t("companyPeople.manage.expirySend")}
            </Button>
          </ManageRow>
        ) : null}
        {can.toggle ? (
          <ManageRow help={person.active ? t(`companyPeople.manage.${words}.onHelp`, { name }) : t(`companyPeople.manage.${words}.offHelp`, { name })}>
            {person.active ? (
              <Button variant="secondary" size="lg" icon={Power} onClick={() => setAsking("off")}>
                {t("companyPeople.turnOff")}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={Power} busy={action.busy === "toggle"} onClick={() => toggle(true)}>
                {t("companyPeople.turnOn")}
              </Button>
            )}
          </ManageRow>
        ) : null}
        {can.password ? (
          <ManageRow help={t("companyPeople.manage.passwordHelp", { name })}>
            <Button variant="secondary" size="lg" icon={KeyRound} onClick={() => setPassword(true)}>
              {t("companyPeople.manage.changePassword")}
            </Button>
          </ManageRow>
        ) : null}
        {can.delete ? (
          <ManageRow help={t(`companyPeople.manage.${words}.deleteHelp`)}>
            <Button variant="danger" size="lg" icon={Trash2} onClick={() => setAsking("delete")}>
              {t(`companyPeople.manage.${words}.delete`)}
            </Button>
          </ManageRow>
        ) : null}
      </div>

      <ConfirmDialog
        open={asking === "off"}
        title={t("companyPeople.confirmOff.title", { name })}
        message={t(`companyPeople.manage.${words}.offMessage`, { name })}
        confirmLabel={t("companyPeople.turnOff")}
        cancelLabel={t("companyPeople.confirmOff.keep")}
        busy={action.busy === "toggle"}
        onCancel={() => setAsking(null)}
        onConfirm={() => toggle(false)}
      />
      <TypedConfirmDialog
        open={asking === "delete"}
        title={t("companyPeople.confirmDelete.title", { name })}
        message={t(`companyPeople.manage.${words}.deleteMessage`, { name })}
        name={name}
        typeLabel={t("companyPeople.confirmDelete.typeLabel", { name })}
        mismatch={t("companyPeople.confirmDelete.mismatch")}
        confirmLabel={t(`companyPeople.manage.${words}.delete`)}
        cancelLabel={t("companyPeople.confirmDelete.keep")}
        busy={action.busy === "delete"}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          action.run(
            "delete",
            () => (kind === "employee" ? deleteEmployee : deleteSupervisor)({ id: person.id }),
            () => {
              setAsking(null);
              router.push(listHref);
            },
          )
        }
      />
      {can.password ? (
        <ChangeUserPasswordDialog
          userId={person.id}
          userName={name}
          open={password}
          onClose={() => setPassword(false)}
          twoStepPath="/company/account/two-step"
        />
      ) : null}
      {can.leavePolicy ? (
        <LeavePolicyDialog
          open={changingPolicy}
          onClose={() => setChangingPolicy(false)}
          employeeId={person.id}
          employeeName={name}
          policies={policies.filter((policy) => policy.value !== currentPolicyId)}
        />
      ) : null}
    </Section>
  );
}
