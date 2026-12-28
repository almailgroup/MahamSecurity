"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { Choice } from "@/lib/people/person-details";
import { DEFAULT_RADIUS_M, RADIUS_MAX_M, SITE_NAME_MAX, siteFormSchema } from "@/lib/people/sites";
import { useServerForm } from "@/lib/use-server-form";
import { addSite, editSite } from "@/server/actions/people-sites";

import { PeopleLink } from "./parts";
import { PlaceFields, placeNames, type PlaceState } from "./place-fields";
import { SiteMap } from "./site-map";

export type SiteEditValues = {
  id: string;
  name: string;
  email: string;
  dial: string;
  digits: string;
  address: string;
  latitude: string;
  longitude: string;
  radiusMetres: string;
};

const coordinate = (value: string) => {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) ? number : null;
};

/**
 * Add or edit a site (a site management account): name, sign-in details, address, its place on
 * the map and the radius in metres within which people may check in.
 */
export function SiteForm({
  site,
  countries,
  place,
  backHref,
}: {
  site?: SiteEditValues;
  countries: Choice[];
  place: PlaceState;
  backHref: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const adding = !site;
  const schema = useMemo(() => siteFormSchema(adding ? "add" : "edit"), [adding]);
  const form = useServerForm(schema);
  const formElement = useRef<HTMLFormElement>(null);
  const latitudeInput = useRef<HTMLInputElement>(null);
  const longitudeInput = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [where, setWhere] = useState<PlaceState>(place);
  const [latitude, setLatitude] = useState(site?.latitude ?? "");
  const [longitude, setLongitude] = useState(site?.longitude ?? "");
  const [radius, setRadius] = useState(site?.radiusMetres ?? String(DEFAULT_RADIUS_M));
  const lat = coordinate(latitude);
  const lng = coordinate(longitude);
  const point: [number, number] | null = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
  const radiusNumber = Number(radius);
  const err = form.fieldError;

  const picked = (newLatitude: number, newLongitude: number) => {
    setLatitude(String(newLatitude));
    setLongitude(String(newLongitude));
    const element = formElement.current;
    for (const [input, value] of [
      [latitudeInput.current, String(newLatitude)],
      [longitudeInput.current, String(newLongitude)],
    ] as const) {
      if (input && element) {
        input.value = value;
        form.handleChange({ currentTarget: element, target: input } as unknown as FormEvent<HTMLFormElement>);
      }
    }
  };

  const onSubmit = form.submit(
    (values) => {
      const input = { id: site?.id, values, places: placeNames(where, countries) };
      return adding ? addSite(input) : editSite(input);
    },
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  return (
    <form ref={formElement} noValidate onSubmit={onSubmit} onChange={form.handleChange} className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">{t("companyPeople.form.requiredNote")}</p>
      <Section title={t("companyPeople.sites.accountSection")} description={t("companyPeople.sites.accountHelp")}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            name="name"
            label={t("companyPeople.sites.name")}
            help={t("companyPeople.sites.nameHelp")}
            error={err("name")}
            defaultValue={site?.name}
            maxLength={SITE_NAME_MAX + 10}
            autoComplete="off"
            autoFocus={adding}
          />
          <TextField
            name="email"
            type="email"
            dir="ltr"
            label={t("companyPeople.form.email")}
            help={t("companyPeople.sites.emailHelp")}
            error={err("email")}
            defaultValue={site?.email}
            autoComplete="off"
          />
        </div>
        <MobileFields label={t("companyPeople.form.mobile")} dialError={err("dial")} mobileError={err("mobile")} defaultDial={site?.dial} defaultDigits={site?.digits} />
        {adding ? (
          <div className="flex max-w-xl flex-col gap-3">
            <PasswordField
              name="password"
              label={t("companyPeople.form.password")}
              help={t("companyPeople.sites.passwordHelp")}
              error={err("password")}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <PasswordChecklist value={password} />
          </div>
        ) : (
          <Notice>{t("companyPeople.sites.signOutNote")}</Notice>
        )}
      </Section>

      <Section title={t("companyPeople.sites.placeSection")} description={t("companyPeople.sites.placeHelp")}>
        <TextField name="address" label={t("companies.employee.address")} error={err("address")} defaultValue={site?.address} autoComplete="off" />
        <PlaceFields
          names={{ country: "countryId", state: "stateId", city: "cityId" }}
          countries={countries}
          value={where}
          onChange={setWhere}
          errors={{ country: err("countryId"), state: err("stateId"), city: err("cityId") }}
        />
        <SiteMap point={point} radiusMetres={Number.isFinite(radiusNumber) && radiusNumber > 0 ? Math.min(radiusNumber, RADIUS_MAX_M) : null} onPick={picked} />
        <p className="text-caption text-fg-muted">{t("companyPeople.sites.mapHelp")}</p>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <TextField
            ref={latitudeInput}
            name="latitude"
            dir="ltr"
            inputMode="decimal"
            label={t("companyPeople.sites.latitude")}
            error={err("latitude")}
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
          />
          <TextField
            ref={longitudeInput}
            name="longitude"
            dir="ltr"
            inputMode="decimal"
            label={t("companyPeople.sites.longitude")}
            error={err("longitude")}
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
          />
          <TextField
            name="radius"
            inputMode="decimal"
            label={t("companyPeople.sites.radiusMetres")}
            help={t("companyPeople.sites.radiusHelp")}
            error={err("radius")}
            value={radius}
            onChange={(event) => setRadius(event.target.value)}
          />
        </div>
      </Section>

      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t border-outline bg-surface/95 px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-end sm:rounded-card sm:border">
        <PeopleLink href={backHref} variant="secondary">
          {t("common.cancel")}
        </PeopleLink>
        <Button type="submit" size="lg" icon={Check} busy={form.pending}>
          {adding ? t("companyPeople.sites.add") : t("companyPeople.form.saveChanges")}
        </Button>
      </div>
    </form>
  );
}
