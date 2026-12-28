"use client";

import { KeyRound, Pencil, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ChangeUserPasswordDialog } from "@/components/account/ChangeUserPasswordDialog";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { useI18n } from "@/i18n/client";
import { deleteSite, setSiteActive } from "@/server/actions/people-sites";

import { ManageRow } from "./person-manage";

/** What can be done with one site. Only allowed buttons are passed in. */
export function SiteManage({
  site,
  editHref,
  listHref,
  can,
}: {
  site: { id: string; name: string; email: string; active: boolean };
  editHref: string | null;
  listHref: string;
  can: { toggle: boolean; password: boolean; delete: boolean };
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useTeamAction();
  const [asking, setAsking] = useState<"off" | "delete" | null>(null);
  const [password, setPassword] = useState(false);
  const name = site.name;
  if (!editHref && !can.toggle && !can.password && !can.delete) return null;

  const toggle = (active: boolean) =>
    action.run("toggle", () => setSiteActive({ id: site.id, search: site.email || site.name, active }), () => {
      setAsking(null);
      router.refresh();
    });

  return (
    <Section title={t("companyPeople.manage.title")}>
      <div className="flex flex-col gap-4">
        {editHref ? (
          <ManageRow help={t("companyPeople.manage.site.editHelp")}>
            <ButtonLink href={editHref} variant="secondary" size="lg" icon={Pencil}>
              {t("companyPeople.edit")}
            </ButtonLink>
          </ManageRow>
        ) : null}
        {can.toggle ? (
          <ManageRow help={site.active ? t("companyPeople.manage.site.onHelp", { name }) : t("companyPeople.manage.site.offHelp", { name })}>
            {site.active ? (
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
          <ManageRow help={t("companyPeople.manage.site.deleteHelp")}>
            <Button variant="danger" size="lg" icon={Trash2} onClick={() => setAsking("delete")}>
              {t("companyPeople.manage.site.delete")}
            </Button>
          </ManageRow>
        ) : null}
      </div>
      <ConfirmDialog
        open={asking === "off"}
        title={t("companyPeople.confirmOff.title", { name })}
        message={t("companyPeople.manage.site.offMessage", { name })}
        confirmLabel={t("companyPeople.turnOff")}
        cancelLabel={t("companyPeople.confirmOff.keep")}
        busy={action.busy === "toggle"}
        onCancel={() => setAsking(null)}
        onConfirm={() => toggle(false)}
      />
      <TypedConfirmDialog
        open={asking === "delete"}
        title={t("companyPeople.confirmDelete.title", { name })}
        message={t("companyPeople.manage.site.deleteMessage", { name })}
        name={name}
        typeLabel={t("companyPeople.confirmDelete.typeLabel", { name })}
        mismatch={t("companyPeople.confirmDelete.mismatch")}
        confirmLabel={t("companyPeople.manage.site.delete")}
        cancelLabel={t("companyPeople.confirmDelete.keep")}
        busy={action.busy === "delete"}
        onCancel={() => setAsking(null)}
        onConfirm={() =>
          action.run("delete", () => deleteSite({ id: site.id }), () => {
            setAsking(null);
            router.push(listHref);
          })
        }
      />
      {can.password ? (
        <ChangeUserPasswordDialog userId={site.id} userName={name} open={password} onClose={() => setPassword(false)} twoStepPath="/company/account/two-step" />
      ) : null}
    </Section>
  );
}
