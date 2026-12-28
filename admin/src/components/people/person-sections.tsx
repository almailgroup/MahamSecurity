import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { getI18n } from "@/i18n/server";
import { formatDay } from "@/lib/companies/format";
import type { Place } from "@/lib/companies/model";
import { imageAddresses } from "@/server/companies";

/** What the details page shows of an employee or a site supervisor. */
export type PersonView = {
  name: string;
  email: string;
  mobile: string;
  gender: "male" | "female" | "other" | "";
  dateOfBirth: string;
  nationality: string;
  qualification: string;
  experience: number | null;
  height: string;
  weight: string;
  number: string;
  /** Employees only. */
  type: string | null;
  sites: string[];
  joinDate: string;
  weekOffDays: number[];
  leavePolicy: string;
  civilId: string;
  civilIdExpiry: string;
  passport: string;
  passportExpiry: string;
  licence: string;
  licenceExpiry: string;
  permanentAddress: string;
  permanentPlace: Place;
  presentAddress: string;
  presentPlace: Place;
  notes: string;
  files: { url: string; name: string }[];
};

/** The details sections (Server Component): person, work, papers, body, addresses, notes, files. */
export async function PersonSections({ person, zone }: { person: PersonView; zone: string }) {
  const { t, locale, intlLocale } = await getI18n();
  const day = (value: string) => formatDay(value, intlLocale, zone);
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
  const genders = {
    male: "companies.employee.genders.male",
    female: "companies.employee.genders.female",
    other: "companies.employee.genders.another",
  } as const;
  const join = (items: string[]) => items.join(locale === "ar" ? "، " : ", ");

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Section title={t("companyPeople.form.steps.person")}>
        <DetailList
          empty={t("companies.notSet")}
          items={[
            { label: t("companies.employee.name"), value: person.name },
            { label: t("companies.employee.email"), value: person.email, ltr: true },
            { label: t("companies.employee.mobile"), value: person.mobile, ltr: true },
            { label: t("companies.employee.gender"), value: person.gender ? t(genders[person.gender]) : "" },
            { label: t("companies.employee.dateOfBirth"), value: day(person.dateOfBirth) },
            { label: t("companies.employee.nationality"), value: person.nationality },
            { label: t("companyPeople.form.height"), value: person.height },
            { label: t("companyPeople.form.weight"), value: person.weight },
          ]}
        />
      </Section>
      <Section title={t("companyPeople.form.steps.work")}>
        <DetailList
          empty={t("companies.notSet")}
          items={[
            { label: t("companies.employee.number"), value: person.number, ltr: true },
            ...(person.type !== null ? [{ label: t("companies.employee.type"), value: person.type }] : []),
            { label: person.sites.length > 1 ? t("companyPeople.details.sites") : t("companies.employee.site"), value: join(person.sites) },
            { label: t("companies.employee.joined"), value: day(person.joinDate) },
            {
              label: t("companies.employee.weekOff"),
              value: join(person.weekOffDays.map((weekday) => t(`companies.weekdays.${weekday}` as "companies.weekdays.0"))),
            },
            { label: t("companies.employee.leavePolicy"), value: person.leavePolicy || t("companies.employee.noLeavePolicy") },
            { label: t("companies.employee.qualification"), value: person.qualification },
            {
              label: t("companies.employee.experience"),
              value: person.experience === null ? "" : t("companies.employee.experienceYears", { count: person.experience }),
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
                  <AreaLink href={address} icon="external" variant="secondary" size="md" newTab>
                    {name}
                  </AreaLink>
                </li>
              ) : null;
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}
