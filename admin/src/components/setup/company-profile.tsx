"use client";

import { ImageOff, ImageUp, Lock, Mail, Phone, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/action-result";
import type { Choice } from "@/lib/people/person-details";
import { companyProfileSchema, LOGO_MAX_BYTES, LOGO_TYPES, type CompanyProfile } from "@/lib/setup/company-profile";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { getLogoUploadTarget, loadProfileCities, loadProfileStates, saveCompanyProfile } from "@/server/actions/setup-settings";

type Contact = { email: string; mobile: string; canChange: boolean; emailHref: string; mobileHref: string } | null;

/** The stored logo, or the new file chosen (an address only this browser can open). */
function LogoPreview({ src }: { src: string }) {
  const { t } = useI18n();
  if (!src) {
    return (
      <span className="flex size-28 flex-none flex-col items-center justify-center gap-2 rounded-card border border-dashed border-outline-strong p-2 text-center text-label text-fg-muted">
        <ImageOff aria-hidden="true" className="size-6" />
        {t("setup.profile.logo.none")}
      </span>
    );
  }
  return (
    <span className="flex size-28 flex-none items-center justify-center rounded-card border border-outline bg-surface p-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- a stored SVG or a file the person just chose */}
      <img src={src} alt={t("setup.profile.logo.alt")} className="max-h-full max-w-full object-contain" />
    </span>
  );
}

/** The company's contact details are the owner's sign-in: they change on the account pages, with a code. */
function ContactSection({ contact }: { contact: NonNullable<Contact> }) {
  const { t } = useI18n();
  return (
    <Section id="contact" title={t("setup.profile.contact.title")} description={t("setup.profile.contact.intro")}>
      <DetailList
        empty={t("setup.profile.notSet")}
        items={[
          { label: t("setup.profile.contact.email"), value: contact.email, ltr: true },
          { label: t("setup.profile.contact.mobile"), value: contact.mobile, ltr: true },
        ]}
      />
      {contact.canChange ? (
        <ButtonRow>
          <ButtonLink href={contact.emailHref} variant="secondary" icon={Mail}>
            {t("setup.profile.contact.changeEmail")}
          </ButtonLink>
          <ButtonLink href={contact.mobileHref} variant="secondary" icon={Phone}>
            {t("setup.profile.contact.changeMobile")}
          </ButtonLink>
        </ButtonRow>
      ) : null}
    </Section>
  );
}

export function CompanyProfileView({
  profile,
  countries,
  states,
  cities,
  placesFailed,
  zones,
  imageBase,
  canEdit,
  contact,
}: {
  profile: CompanyProfile;
  countries: Choice[];
  states: Choice[];
  cities: Choice[];
  placesFailed: boolean;
  zones: string[];
  imageBase: string;
  canEdit: boolean;
  contact: Contact;
}) {
  const { t } = useI18n();
  const logo = profile.logo ? `${imageBase.replace(/\/$/, "")}/${profile.logo}` : "";
  if (!canEdit) {
    return (
      <div className="flex flex-col gap-6">
        <Notice kind="info">{t("setup.settings.readOnly")}</Notice>
        <Section title={t("setup.profile.details.title")}>
          <div className="flex flex-col gap-6 sm:flex-row">
            <LogoPreview src={logo} />
            <DetailList
              className="flex-1"
              empty={t("setup.profile.notSet")}
              items={[
                { label: t("setup.profile.fields.companyName"), value: profile.companyName },
                { label: t("setup.profile.fields.address"), value: profile.address },
                { label: t("setup.profile.fields.country"), value: profile.country },
                { label: t("setup.profile.fields.state"), value: profile.state },
                { label: t("setup.profile.fields.city"), value: profile.city },
                { label: t("setup.profile.fields.zipcode"), value: profile.zipcode, ltr: true },
                { label: t("setup.profile.fields.zone"), value: profile.zone, ltr: true },
              ]}
            />
          </div>
        </Section>
        {contact ? <ContactSection contact={contact} /> : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <ProfileForm profile={profile} countries={countries} states={states} cities={cities} placesFailed={placesFailed} zones={zones} storedLogo={logo} />
      {contact ? <ContactSection contact={contact} /> : null}
    </div>
  );
}

type LogoChoice = { kind: "keep" } | { kind: "remove" } | { kind: "new"; file: File; preview: string };

function ProfileForm({
  profile,
  countries,
  states: storedStates,
  cities: storedCities,
  placesFailed,
  zones,
  storedLogo,
}: {
  profile: CompanyProfile;
  countries: Choice[];
  states: Choice[];
  cities: Choice[];
  placesFailed: boolean;
  zones: string[];
  storedLogo: string;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useServerForm(companyProfileSchema);
  const fileInput = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<LogoChoice>({ kind: "keep" });
  const [logoError, setLogoError] = useState("");
  const [place, setPlace] = useState({ countryId: profile.countryId, stateId: profile.stateId, cityId: profile.cityId, states: storedStates, cities: storedCities });
  const [placeFailed, setPlaceFailed] = useState(placesFailed);
  const [loading, startLoading] = useTransition();
  const locked = Boolean(profile.zone);
  const zoneOptions = locked || zones.includes(profile.zone) ? zones : [...zones, profile.zone];

  useEffect(() => () => (logo.kind === "new" ? URL.revokeObjectURL(logo.preview) : undefined), [logo]);

  const label = (list: Choice[], value: string) => list.find((entry) => entry.value === value)?.label ?? "";
  const chooseCountry = (countryId: string) => {
    setPlace({ countryId, stateId: "", cityId: "", states: [], cities: [] });
    if (!countryId) return;
    startLoading(async () => {
      const result = await loadProfileStates(countryId);
      if (!result.ok && result.error.kind === "signedOut") return goToSignIn(locale);
      setPlaceFailed(!result.ok);
      setPlace({ countryId, stateId: "", cityId: "", states: result.ok ? result.data : [], cities: [] });
    });
  };
  const chooseState = (stateId: string) => {
    setPlace((current) => ({ ...current, stateId, cityId: "", cities: [] }));
    if (!stateId) return;
    startLoading(async () => {
      const result = await loadProfileCities(stateId);
      if (!result.ok && result.error.kind === "signedOut") return goToSignIn(locale);
      setPlaceFailed(!result.ok);
      setPlace((current) => ({ ...current, stateId, cityId: "", cities: result.ok ? result.data : [] }));
    });
  };

  const pickFile = (file: File | undefined) => {
    setLogoError("");
    if (!file) return;
    if (!(LOGO_TYPES as readonly string[]).includes(file.type) && !/\.svg$/i.test(file.name)) return setLogoError(t("setup.profile.errors.logoType"));
    if (file.size > LOGO_MAX_BYTES) return setLogoError(t("setup.profile.errors.logoSize"));
    setLogo({ kind: "new", file, preview: URL.createObjectURL(file) });
  };

  /** Step 1 and 2 of a new logo: an address from the server, then the browser sends the file there. */
  const uploadLogo = async (file: File): Promise<{ ok: true; key: string } | { ok: false; result: ActionResult }> => {
    const target = await getLogoUploadTarget({ fileType: "image/svg+xml", fileSize: file.size, fileName: file.name });
    if (!target.ok) return { ok: false, result: target };
    const sent = await fetch(target.data.url, { method: "PUT", body: file, headers: { "Content-Type": "image/svg+xml" } })
      .then((response) => response.ok)
      .catch(() => false);
    if (!sent) return { ok: false, result: { ok: false, error: { kind: "message", message: t("setup.profile.errors.logoUpload") } } };
    return { ok: true, key: target.data.fileKey };
  };

  const shown = logo.kind === "new" ? logo.preview : logo.kind === "remove" ? "" : storedLogo;
  const names = { country: label(countries, place.countryId), state: label(place.states, place.stateId), city: label(place.cities, place.cityId) };
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        async (values) => {
          let key: string | undefined;
          if (logo.kind === "new") {
            const uploaded = await uploadLogo(logo.file);
            if (!uploaded.ok) return uploaded.result;
            key = uploaded.key;
          }
          return saveCompanyProfile({ values, names, logo: logo.kind === "remove" ? "" : key });
        },
        (result) => {
          setLogo({ kind: "keep" });
          toast.success(result.message ?? t("setup.profile.saved"));
        },
      )}
      className="flex flex-col gap-6"
    >
      <Section id="logo" title={t("setup.profile.logo.title")} description={t("setup.profile.logo.help")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <LogoPreview src={shown} />
          <div className="flex flex-col gap-3">
            <input
              ref={fileInput}
              type="file"
              accept=".svg,image/svg+xml"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                pickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <ButtonRow>
              <Button type="button" variant="secondary" icon={ImageUp} onClick={() => fileInput.current?.click()}>
                {shown ? t("setup.profile.logo.change") : t("setup.profile.logo.choose")}
              </Button>
              {logo.kind !== "keep" && storedLogo ? (
                <Button type="button" variant="ghost" icon={Undo2} onClick={() => setLogo({ kind: "keep" })}>
                  {t("setup.profile.logo.undo")}
                </Button>
              ) : shown ? (
                <Button type="button" variant="ghost" icon={Trash2} onClick={() => setLogo(logo.kind === "new" ? { kind: "keep" } : { kind: "remove" })}>
                  {t("setup.profile.logo.remove")}
                </Button>
              ) : null}
            </ButtonRow>
            {logo.kind === "new" ? <p className="text-label text-fg">{t("setup.profile.logo.chosen")}</p> : null}
            {logo.kind === "remove" ? <p className="text-label text-fg">{t("setup.profile.logo.removing")}</p> : null}
            {logoError ? (
              <p role="alert" className="text-label font-medium text-danger-fg">
                {logoError}
              </p>
            ) : null}
          </div>
        </div>
      </Section>

      <Section id="details" title={t("setup.profile.details.title")}>
        <TextField name="companyName" label={t("setup.profile.fields.companyName")} defaultValue={profile.companyName} maxLength={100} autoComplete="organization" error={form.fieldError("companyName")} />
        <TextField
          name="address"
          label={t("setup.profile.fields.address")}
          help={t("setup.profile.fields.addressHelp")}
          defaultValue={profile.address}
          maxLength={255}
          autoComplete="street-address"
          error={form.fieldError("address")}
        />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Select
            name="countryId"
            label={t("setup.profile.fields.country")}
            value={place.countryId}
            error={form.fieldError("countryId")}
            onChange={(event) => chooseCountry(event.target.value)}
            placeholder={t("setup.profile.choose.country")}
            options={countries}
          />
          <Select
            name="stateId"
            label={t("setup.profile.fields.state")}
            optional
            value={place.stateId}
            disabled={loading || place.states.length === 0}
            help={place.countryId && !loading && place.states.length === 0 && !placeFailed ? t("setup.profile.noStates") : undefined}
            onChange={(event) => chooseState(event.target.value)}
            placeholder={t("setup.profile.choose.state")}
            options={place.states}
          />
          <Select
            name="cityId"
            label={t("setup.profile.fields.city")}
            optional
            value={place.cityId}
            disabled={loading || place.cities.length === 0}
            help={place.stateId && !loading && place.cities.length === 0 && !placeFailed ? t("setup.profile.noCities") : undefined}
            onChange={(event) => setPlace((current) => ({ ...current, cityId: event.target.value }))}
            placeholder={t("setup.profile.choose.city")}
            options={place.cities}
          />
        </div>
        {placeFailed ? <Notice kind="error">{t("setup.profile.placesFailed")}</Notice> : null}
        <TextField name="zipcode" label={t("setup.profile.fields.zipcode")} defaultValue={profile.zipcode} maxLength={10} autoComplete="postal-code" dir="ltr" inputClassName="max-w-48" error={form.fieldError("zipcode")} />
      </Section>

      <Section id="zone" title={t("setup.profile.zone.title")} description={t("setup.profile.zone.help")}>
        {locked ? (
          <div className="flex items-start gap-3">
            <Lock aria-hidden="true" className="mt-0.5 size-5 flex-none text-fg-muted" />
            <div className="flex flex-col gap-1">
              <bdi dir="ltr" className="text-body font-semibold text-fg">
                {profile.zone}
              </bdi>
              <p className="text-label text-fg-muted">{t("setup.profile.zone.locked")}</p>
            </div>
            <input type="hidden" name="zone" value={profile.zone} />
          </div>
        ) : (
          <Select
            name="zone"
            label={t("setup.profile.fields.zone")}
            help={t("setup.profile.zone.first")}
            defaultValue=""
            dir="ltr"
            error={form.fieldError("zone")}
            placeholder={t("setup.profile.choose.zone")}
            options={zoneOptions.map((zone) => ({ value: zone, label: zone }))}
          />
        )}
      </Section>

      <div className="flex flex-col gap-3">
        <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
        <p className="text-body text-fg-muted">{t("setup.profile.saveHelp")}</p>
        <ButtonRow>
          <Button type="submit" size="lg" busy={form.pending}>
            {t("setup.profile.save")}
          </Button>
        </ButtonRow>
      </div>
    </form>
  );
}
