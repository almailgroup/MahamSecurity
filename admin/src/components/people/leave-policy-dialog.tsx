"use client";

import { ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { Button } from "@/components/ui/button";
import { Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import type { PolicyPreview } from "@/lib/people/leave";
import type { Choice } from "@/lib/people/person-details";
import { goToSignIn } from "@/lib/use-server-form";
import { confirmLeavePolicy, previewLeavePolicy } from "@/server/actions/people-employees";

/**
 * Changes an employee's leave policy like the old edit page: choose the new policy, see what
 * the employee has now and what the new policy gives, lower any days if needed, then confirm.
 */
export function LeavePolicyDialog({
  open,
  onClose,
  employeeId,
  employeeName,
  policies,
}: {
  open: boolean;
  onClose: () => void;
  employeeId: string;
  employeeName: string;
  policies: Choice[];
}) {
  const { t, formatNumber, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [policyId, setPolicyId] = useState("");
  const [preview, setPreview] = useState<PolicyPreview | null>(null);
  const [days, setDays] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const close = () => {
    setPolicyId("");
    setPreview(null);
    setDays({});
    setProblem(null);
    setFieldErrors({});
    onClose();
  };

  const failed = (error: ActionError) => {
    if (error.kind === "signedOut") return goToSignIn(locale);
    if (error.kind === "fields") setFieldErrors(error.fields);
    else setProblem(error);
  };

  const look = () =>
    start(async () => {
      setProblem(null);
      setFieldErrors({});
      if (!policyId) {
        setFieldErrors({ policyId: t("companyPeople.leave.choosePolicy") });
        return;
      }
      const result = await previewLeavePolicy({ id: employeeId, policyId });
      if (!result.ok) return failed(result.error);
      setPreview(result.data);
      setDays(Object.fromEntries(result.data.next.map((row) => [row.code, String(row.allocated)])));
    });

  const confirm = () =>
    start(async () => {
      setProblem(null);
      setFieldErrors({});
      const result = await confirmLeavePolicy({ id: employeeId, policyId, days });
      if (!result.ok) return failed(result.error);
      if (result.message) toast.success(result.message);
      close();
      router.refresh();
    });

  return (
    <FormDialog open={open} title={t("companyPeople.leave.title", { name: employeeName })} onClose={close}>
      <div className="flex flex-col gap-5">
        {!preview ? (
          <>
            <p className="text-body text-fg-muted">{t("companyPeople.leave.intro")}</p>
            <Select
              name="policyId"
              label={t("companyPeople.leave.newPolicy")}
              value={policyId}
              error={fieldErrors.policyId}
              onChange={(event) => setPolicyId(event.target.value)}
              options={[{ value: "", label: t("companyPeople.form.choose") }, ...policies]}
            />
            <FormProblem problem={problem} onRetry={look} retrying={pending} />
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" size="lg" onClick={close}>
                {t("common.cancel")}
              </Button>
              <Button size="lg" icon={ArrowRight} flipIconInRtl busy={pending} onClick={look}>
                {t("companyPeople.leave.seeChanges")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-body text-fg">{t("companyPeople.leave.previewIntro", { policy: preview.newPolicyName })}</p>
            {preview.current.length > 0 ? (
              <div className="flex flex-col gap-2">
                <h3 className="text-body font-semibold text-fg">{t("companyPeople.leave.now")}</h3>
                <ul className="flex flex-col gap-1 text-body text-fg">
                  {preview.current.map((row) => (
                    <li key={row.code}>
                      {t("companyPeople.leave.nowRow", {
                        name: row.name,
                        taken: formatNumber(row.taken),
                        allocated: formatNumber(row.allocated),
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {preview.next.length === 0 ? (
              <Notice>{t("companyPeople.leave.noTypes")}</Notice>
            ) : (
              <div className="flex flex-col gap-3">
                <h3 className="text-body font-semibold text-fg">{t("companyPeople.leave.next")}</h3>
                <p className="text-caption text-fg-muted">{t("companyPeople.leave.daysHelp")}</p>
                {preview.next.map((row) => (
                  <TextField
                    key={row.code}
                    name={`days-${row.code}`}
                    label={t("companyPeople.leave.daysLabel", { name: row.name, allocated: formatNumber(row.allocated) })}
                    inputMode="decimal"
                    value={days[row.code] ?? ""}
                    error={fieldErrors[`days-${row.code}`]}
                    onChange={(event) => setDays((current) => ({ ...current, [row.code]: event.target.value }))}
                  />
                ))}
              </div>
            )}
            <FormProblem problem={problem} onRetry={confirm} retrying={pending} />
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" size="lg" onClick={() => setPreview(null)}>
                {t("companyPeople.leave.back")}
              </Button>
              <Button size="lg" icon={Check} busy={pending} onClick={confirm}>
                {t("companyPeople.leave.confirm")}
              </Button>
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}
