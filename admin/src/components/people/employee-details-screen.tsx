import { UserRound } from "lucide-react";

import { Avatar } from "@/components/account/avatar";
import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess, oldPortalPage, type PanelName } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { safeZone } from "@/lib/companies/dates";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { toEmployeeDetails } from "@/lib/companies/model";
import { imageAddresses } from "@/server/companies";
import { requirePanelRule } from "@/server/panel";
import { loadEmployeeRaw, loadLeaveBalances, loadLeavePolicyChoices } from "@/server/people";

import { OnOffBadge, PeopleLink } from "./parts";
import { PersonManage } from "./person-manage";
import { PersonSections } from "./person-sections";

const papersExpired = (dates: string[], now: number) => dates.some((value) => value && Date.parse(value) < now);

/** One employee (inventory §4.4), in either panel. Site management only looks. */
export async function EmployeeDetailsScreen({
  panel,
  params,
  searchParams,
}: {
  panel: PanelName;
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requirePanelRule(panel, peopleAccess.employeeView);
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { viewer, session } = access;
  const { id } = await params;
  const { t, locale, formatNumber } = await getI18n();
  const base = localizePath(locale, panel === "company" ? "/company/employees" : "/site/employees");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.employees.back")}
    </PeopleLink>
  );
  const loaded = isObjectId(id) ? await loadEmployeeRaw(id) : ({ ok: true, value: null } as const);
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const raw = loaded.value;
  const person = typeof raw === "object" && raw !== null && "_id" in raw ? toEmployeeDetails(raw as Record<string, unknown>) : null;
  if (!person || !person.id) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={UserRound}>{t("companyPeople.employees.notFound")}</EmptyState>
      </div>
    );
  }

  const company = panel === "company";
  const can = {
    edit: company && canPanelAccess(viewer, peopleAccess.employeeEdit),
    toggle: company && canPanelAccess(viewer, peopleAccess.employeeEdit),
    delete: company && canPanelAccess(viewer, peopleAccess.employeeDelete),
    password: company && canPanelAccess(viewer, peopleAccess.employeePassword),
    expiryNotice: company && canPanelAccess(viewer, peopleAccess.expiryNotice),
    leavePolicy: company && canPanelAccess(viewer, peopleAccess.employeeEdit),
    balances: canPanelAccess(viewer, peopleAccess.leaveBalance, panel),
    salary: company && canPanelAccess(viewer, peopleAccess.salaryHistory),
  };
  const zone = safeZone(session.user.attendanceTimezone);
  const expired = papersExpired([person.civilIdExpiry, person.passportExpiry, person.licenceExpiry], new Date().getTime());
  const inner = (raw as { guard?: { leavePolicyId?: unknown } }).guard;
  const policyField = inner?.leavePolicyId;
  const currentPolicyId =
    typeof policyField === "string" ? policyField : typeof policyField === "object" && policyField !== null ? String((policyField as { _id?: unknown })._id ?? "") : "";
  const [balances, policies] = await Promise.all([
    can.balances ? loadLeaveBalances(person.id) : Promise.resolve(null),
    can.leavePolicy ? loadLeavePolicyChoices("employee") : Promise.resolve([]),
  ]);
  const images = imageAddresses(person.photo);
  const editHref = can.edit ? `${base}/${person.id}/edit?from=${encodeURIComponent(back)}` : null;

  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={person.name} photo={images.photo} thumb={images.thumb} size="lg" />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title font-bold break-words text-fg">{person.name}</h1>
          {person.type ? <p className="text-body text-fg-muted">{person.type}</p> : null}
          <div className="flex flex-wrap gap-2">
            <OnOffBadge active={person.active} />
            {expired ? <StatusBadge tone="danger">{t("companyPeople.employees.papersExpired")}</StatusBadge> : null}
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-6">
        {company ? (
          <PersonManage
            kind="employee"
            person={{ id: person.id, name: person.name, email: person.email || person.mobile, active: person.active }}
            editHref={editHref}
            listHref={back}
            can={can}
            papersExpired={expired}
            policies={policies}
            currentPolicyId={currentPolicyId}
          />
        ) : null}
        {balances ? (
          <Section title={t("companyPeople.leave.balanceTitle")} description={balances.ok && balances.value.policyName ? t("companyPeople.leave.balancePolicy", { policy: balances.value.policyName }) : undefined}>
            {!balances.ok ? (
              <p className="text-body text-fg-muted">{errorText(balances.error, t)}</p>
            ) : balances.value.balances.length === 0 ? (
              <p className="text-body text-fg-muted">{t("companyPeople.leave.noBalance")}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {balances.value.balances.map((row) => (
                  <li key={row.code} className="flex flex-col gap-1 rounded-control border border-outline p-4">
                    <span className="text-body font-semibold text-fg">{row.name}</span>
                    <span className="text-body text-fg">
                      {t("companyPeople.leave.left", { left: formatNumber(row.remaining), allocated: formatNumber(row.allocated) })}
                    </span>
                    <span className="text-caption text-fg-muted">{t("companyPeople.leave.taken", { count: row.taken })}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}
        {can.salary ? (
          <Section title={t("companyPeople.details.salaryTitle")} description={t("companyPeople.details.salaryHelp")}>
            <PeopleLink
              href={oldPortalPage("company", locale, `/payroll/salary-history?guardId=${person.id}`)}
              icon="external"
              variant="secondary"
              size="md"
              newTab
              className="self-start"
            >
              {t("companyPeople.details.salaryOpen")}
            </PeopleLink>
          </Section>
        ) : null}
        <PersonSections
          zone={zone}
          person={{
            ...person,
            type: person.type,
            sites: person.site ? [person.site] : [],
          }}
        />
      </div>
    </div>
  );
}
