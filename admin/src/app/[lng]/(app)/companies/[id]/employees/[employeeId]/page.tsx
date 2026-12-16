import { UserRound } from "lucide-react";

import { Avatar } from "@/components/account/avatar";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { companyAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatDay } from "@/lib/companies/format";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import type { Place } from "@/lib/companies/model";
import { requireAccess } from "@/server/auth";
import { imageAddresses, loadCompany, loadEmployee } from "@/server/companies";

export const generateMetadata = pageMetadata("companies");

/** One employee of a company, read only (the old "View employee" screen). */
export default async function EmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; employeeId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(companyAccess.employee);
  if (!access.allowed) return <NoAccess />;
  const { id, employeeId } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const companyBase = localizePath(locale, `/companies/${id}`);
  const back = safeReturnPath(firstParam((await searchParams).from), `${companyBase}?tab=employees`);
  const [company, employee] = await Promise.all([
    isObjectId(id) ? loadCompany(id) : Promise.resolve({ ok: true as const, value: null }),
    isObjectId(employeeId) ? loadEmployee(employeeId) : Promise.resolve({ ok: true as const, value: null }),
  ]);
  const companyName = company.ok && company.value ? company.value.companyName : "";
  const backLink = (
    <AreaLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {companyName ? t("companies.employee.back", { name: companyName }) : t("companies.allCompanies")}
    </AreaLink>
  );
  if (!employee.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(employee.error, t)}</RetryError>
      </div>
    );
  }
  const person = employee.value;
  if (!person) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={UserRound}>{t("companies.employee.notFound")}</EmptyState>
      </div>
    );
  }

  const day = (value: string) => formatDay(value, intlLocale);
  const now = new Date().getTime();
  const expiry = (value: string) =>
    value ? (
      <span className="flex flex-wrap items-center gap-2">
        <span>{day(value)}</span>
        {Date.parse(value) < now ? <StatusBadge tone="danger">{t("companies.employee.expired")}</StatusBadge> : null}
      </span>
    ) : (
      ""
    );
  const place = (address: string, where: Place) => [
    { label: t("companies.employee.country"), value: where.country },
    { label: t("companies.employee.state"), value: where.state },
    { label: t("companies.employee.city"), value: where.city },
    { label: t("companies.employee.address"), value: address },
  ];
  const images = imageAddresses(person.photo);
  const genders = {
    male: "companies.employee.genders.male",
    female: "companies.employee.genders.female",
    other: "companies.employee.genders.another",
  } as const;

  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={person.name} photo={images.photo} thumb={images.thumb} size="lg" />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title font-bold break-words text-fg">{person.name}</h1>
          {companyName ? <p className="text-body text-fg-muted">{companyName}</p> : null}
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone={person.active ? "success" : "neutral"}>
              {person.active ? t("companies.status.active") : t("companies.status.off")}
            </StatusBadge>
          </div>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section title={t("companies.employee.personal")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.employee.name"), value: person.name },
              { label: t("companies.employee.email"), value: person.email, ltr: true },
              { label: t("companies.employee.mobile"), value: person.mobile, ltr: true },
              { label: t("companies.employee.gender"), value: person.gender ? t(genders[person.gender]) : "" },
              { label: t("companies.employee.dateOfBirth"), value: day(person.dateOfBirth) },
              { label: t("companies.employee.nationality"), value: person.nationality },
              { label: t("companies.employee.language"), value: person.language },
              { label: t("companies.employee.qualification"), value: person.qualification },
              {
                label: t("companies.employee.experience"),
                value:
                  person.experience === null
                    ? ""
                    : t("companies.employee.experienceYears", { count: person.experience }),
              },
            ]}
          />
        </Section>
        <Section title={t("companies.employee.work")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.employee.number"), value: person.number, ltr: true },
              { label: t("companies.employee.type"), value: person.type },
              { label: t("companies.employee.site"), value: person.site },
              { label: t("companies.employee.joined"), value: day(person.joinDate) },
              {
                label: t("companies.employee.weekOff"),
                value: person.weekOffDays
                  .map((weekday) => t(`companies.weekdays.${weekday}` as "companies.weekdays.0"))
                  .join(locale === "ar" ? "، " : ", "),
              },
              {
                label: t("companies.employee.leavePolicy"),
                value: person.leavePolicy || t("companies.employee.noLeavePolicy"),
              },
            ]}
          />
        </Section>
        <Section title={t("companies.employee.identity")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.employee.civilId"), value: person.civilId, ltr: true },
              { label: t("companies.employee.civilIdExpiry"), value: expiry(person.civilIdExpiry) },
              { label: t("companies.employee.passport"), value: person.passport, ltr: true },
              { label: t("companies.employee.passportExpiry"), value: expiry(person.passportExpiry) },
              { label: t("companies.employee.licence"), value: person.licence, ltr: true },
              { label: t("companies.employee.licenceExpiry"), value: expiry(person.licenceExpiry) },
            ]}
          />
        </Section>
        <Section title={t("companies.employee.body")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.employee.height"), value: person.height },
              { label: t("companies.employee.weight"), value: person.weight },
            ]}
          />
        </Section>
        <Section title={t("companies.employee.permanentAddress")}>
          <DetailList empty={t("companies.notSet")} items={place(person.permanentAddress, person.permanentPlace)} />
        </Section>
        <Section title={t("companies.employee.presentAddress")}>
          <DetailList empty={t("companies.notSet")} items={place(person.presentAddress, person.presentPlace)} />
        </Section>
        <Section title={t("companies.employee.notesTitle")}>
          {person.notes ? (
            <p dir="auto" className="text-start text-body whitespace-pre-line text-fg">
              {person.notes}
            </p>
          ) : (
            <p className="text-body text-fg-muted">{t("companies.employee.noNotes")}</p>
          )}
        </Section>
        <Section title={t("companies.employee.files")}>
          {person.files.length === 0 ? (
            <p className="text-body text-fg-muted">{t("companies.employee.noFiles")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {person.files.map((file, index) => {
                const name = file.name || t("companies.employee.file", { number: index + 1 });
                const address = imageAddresses(file.url).photo;
                return address ? (
                  <li key={`${file.url}-${index}`}>
                    <AreaLink
                      href={address}
                      icon="external"
                      variant="secondary"
                      size="md"
                      newTab
                      ariaLabel={t("companies.employee.openFile", { name })}
                    >
                      {name}
                    </AreaLink>
                  </li>
                ) : null;
              })}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
