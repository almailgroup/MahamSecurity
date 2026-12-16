"use client";

import { Building2, Camera, Check, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { packageOptions } from "@/components/companies/package-choice";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DateField, FieldError, PasswordField, Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/action-result";
import { DEFAULT_ZONE, nextDay, ymdInZone } from "@/lib/companies/dates";
import type { PackageSummary } from "@/lib/companies/model";
import { companyAddSchema, companyEditSchema, companyRenewingEditSchema } from "@/lib/companies/schemas";
import { splitMobile } from "@/lib/phone";
import { useServerForm } from "@/lib/use-server-form";
import { addCompany, editCompany, getCompanyPhotoUploadUrl } from "@/server/actions/companies";

/** The company being edited, as the form needs it. */
export type FormCompany = {
  id: string;
  cmpName: string;
  ownerName: string;
  email: string;
  mobile: string;
  photo: string | null;
  zone: string;
  packageId: string;
  packageTitle: string;
  /** "8 Dec 2026", or "" when there is no end day. */
  endsOn: string;
  /** The package has ended (or there is none): a new package and end day are needed. */
  packageEditable: boolean;
};

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
const PHOTO_WIDTH = 256;

type Photo = { kind: "keep" } | { kind: "remove" } | { kind: "new"; blob: Blob; preview: string };

/** Like the old portal: at most 256 pixels wide, JPEG. Falls back to the picture as chosen. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.7));
    return blob ?? file;
  } catch {
    return file;
  }
}

/**
 * Add or edit a company on its own page, in sections: company, owner, package, photo. The rules
 * match the server's. A new photo is uploaded first (upload address → browser → save with the
 * form); a failed upload stops the save and says so.
 */
export function CompanyForm({
  company,
  packages,
  backHref,
  addPackageHref,
  zoneOptions,
}: {
  /** Absent when adding. */
  company?: FormCompany;
  /**
   * Time zone choices with their "GMT+3" labels, worked out once on the server: the browser's own
   * list and labels can differ from the server's, which would break the page as it loads.
   */
  zoneOptions: { value: string; label: string }[];
  /** null: the packages could not be loaded. */
  packages: PackageSummary[] | null;
  backHref: string;
  /** Where to add a package when there is none (only when allowed). */
  addPackageHref: string | null;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const router = useRouter();
  const toast = useToast();
  const adding = !company;
  const packageEditable = adding || company.packageEditable;
  const fixedZone = company?.zone ?? DEFAULT_ZONE;
  const [form] = useState(() =>
    adding ? companyAddSchema : company.packageEditable ? companyRenewingEditSchema(fixedZone) : companyEditSchema,
  );
  const checked = useServerForm(form);
  const [password, setPassword] = useState("");
  const [zone, setZone] = useState(fixedZone);
  const [photo, setPhoto] = useState<Photo>({ kind: "keep" });
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const phone = company ? splitMobile(company.mobile) : null;
  const tomorrow = nextDay(ymdInZone(new Date(), zone));

  // The preview address is freed when it is replaced or the page closes.
  const preview = photo.kind === "new" ? photo.preview : null;
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const choosePhoto = async (file: File) => {
    setPhotoProblem(null);
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoProblem(t("companies.form.photoWrongType"));
    if (file.size > PHOTO_MAX_BYTES) return setPhotoProblem(t("companies.form.photoTooBig"));
    const blob = await shrinkPhoto(file);
    setPhoto({ kind: "new", blob, preview: URL.createObjectURL(blob) });
  };

  /** Uploads a new photo; `undefined` keeps the current one, `null` removes it. */
  const uploadPhoto = async (): Promise<
    { ok: true; key: string | null | undefined } | { ok: false; result: ActionResult }
  > => {
    if (photo.kind === "keep") return { ok: true, key: undefined };
    if (photo.kind === "remove") return { ok: true, key: null };
    const fileType = photo.blob.type || "image/jpeg";
    const extension = fileType === "image/png" ? "png" : fileType === "image/webp" ? "webp" : "jpg";
    const address = await getCompanyPhotoUploadUrl({
      fileName: `company.${extension}`,
      fileType,
      fileSize: photo.blob.size,
    });
    if (!address.ok) return { ok: false, result: address };
    const sent = await fetch(address.data.url, {
      method: "PUT",
      body: photo.blob,
      headers: { "Content-Type": fileType },
    })
      .then((response) => response.ok)
      .catch(() => false);
    if (!sent)
      return { ok: false, result: { ok: false, error: { kind: "message", message: t("companies.form.photoFailed") } } };
    return { ok: true, key: address.data.fileKey };
  };

  const onSubmit = checked.submit(
    async (values) => {
      const uploaded = await uploadPhoto();
      if (!uploaded.ok) return uploaded.result;
      const photoValue = uploaded.key === undefined ? {} : { photo: uploaded.key };
      return company ? editCompany({ id: company.id, values, ...photoValue }) : addCompany({ values, ...photoValue });
    },
    (result) => {
      toast.success(result.message ?? (adding ? t("companies.form.added") : t("companies.form.saved")));
      router.push(backHref);
    },
  );

  const shownPhoto = photo.kind === "new" ? photo.preview : photo.kind === "remove" ? null : (company?.photo ?? null);
  const choices = packageOptions(packages ?? [], i18n);
  const currentPackage = company && choices.some((entry) => entry.value === company.packageId) ? company.packageId : "";

  return (
    <form noValidate onSubmit={onSubmit} onChange={checked.handleChange} className="flex max-w-3xl flex-col gap-6">
      <Section title={t("companies.form.companySection")}>
        <TextField
          name="cmpName"
          label={t("companies.form.cmpName")}
          help={t("companies.form.cmpNameHelp")}
          error={checked.fieldError("cmpName")}
          defaultValue={company?.cmpName}
          autoComplete="organization"
          maxLength={110}
          autoFocus={adding}
        />
      </Section>

      <Section title={t("companies.form.ownerSection")}>
        <TextField
          name="name"
          label={t("companies.form.name")}
          error={checked.fieldError("name")}
          defaultValue={company?.ownerName}
          autoComplete="off"
          maxLength={110}
        />
        <TextField
          name="email"
          type="email"
          label={t("companies.form.email")}
          help={t("companies.form.emailHelp")}
          error={checked.fieldError("email")}
          defaultValue={company?.email}
          autoComplete="off"
          dir="ltr"
          maxLength={110}
        />
        <MobileFields
          label={t("companies.form.mobile")}
          dialError={checked.fieldError("dial")}
          mobileError={checked.fieldError("mobile")}
          defaultDial={phone?.dial}
          defaultDigits={phone?.digits}
        />
        {adding ? (
          <div className="flex flex-col gap-3">
            <PasswordField
              name="password"
              label={t("companies.form.password")}
              help={t("companies.form.passwordHelp")}
              error={checked.fieldError("password")}
              autoComplete="new-password"
              dir="ltr"
              maxLength={20}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <PasswordChecklist value={password} />
          </div>
        ) : null}
      </Section>

      <Section title={t("companies.form.packageSection")}>
        {packageEditable ? (
          <>
            {company ? <Notice kind="info">{t("companies.form.renewWarning")}</Notice> : null}
            {packages === null ? (
              <Notice kind="error">{t("companies.form.packagesFailed")}</Notice>
            ) : packages.length === 0 ? (
              <Notice
                kind="error"
                action={
                  addPackageHref ? (
                    <AreaLink href={addPackageHref} icon="add" variant="secondary" size="md">
                      {t("companies.form.addPackage")}
                    </AreaLink>
                  ) : null
                }
              >
                {t("companies.form.noPackages")}
              </Notice>
            ) : null}
            <Select
              name="packageId"
              label={t("companies.form.package")}
              placeholder={t("companies.form.packagePlaceholder")}
              options={choices}
              defaultValue={currentPackage}
              error={checked.fieldError("packageId")}
            />
            {adding ? (
              <Select
                name="attendanceTimezone"
                label={t("companies.form.timezone")}
                help={t("companies.form.timezoneHelp")}
                options={zoneOptions}
                defaultValue={DEFAULT_ZONE}
                onChange={(event) => setZone(event.target.value)}
                error={checked.fieldError("attendanceTimezone")}
              />
            ) : null}
            <DateField
              name="expiryDate"
              label={t("companies.form.expiry")}
              help={t("companies.form.expiryHelp")}
              min={tomorrow}
              error={checked.fieldError("expiryDate")}
              dir="ltr"
            />
          </>
        ) : (
          <Notice kind="info">{t("companies.form.packageLocked", { date: company.endsOn })}</Notice>
        )}
        {company ? (
          <DetailList
            empty={t("companies.notSet")}
            items={[
              ...(packageEditable
                ? []
                : [
                    { label: t("companies.page.packageName"), value: company.packageTitle },
                    { label: t("companies.page.endsOn"), value: company.endsOn },
                  ]),
              { label: t("companies.form.timezone"), value: zoneOptions.find((option) => option.value === company.zone)?.label ?? company.zone, ltr: true },
            ]}
          />
        ) : null}
      </Section>

      <Section title={t("companies.form.photoSection")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-card border border-outline bg-surface-muted">
            {shownPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview or a stored photo
              <img src={shownPhoto} alt={t("companies.page.photoAlt")} className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-caption text-fg-muted">
                <Building2 aria-hidden="true" className="size-8" />
                {t("companies.form.noPhoto")}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-label font-medium text-fg">{t("companies.form.photo")}</p>
            <p className="text-caption text-fg-muted">{t("companies.form.photoHelp")}</p>
            <input
              ref={fileInput}
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void choosePhoto(file);
              }}
            />
            <ButtonRow>
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={Camera}
                onClick={() => fileInput.current?.click()}
              >
                {shownPhoto ? t("companies.form.changePhoto") : t("companies.form.addPhoto")}
              </Button>
              {shownPhoto ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  icon={Trash2}
                  onClick={() => {
                    setPhotoProblem(null);
                    setPhoto(company?.photo ? { kind: "remove" } : { kind: "keep" });
                  }}
                >
                  {t("companies.form.removePhoto")}
                </Button>
              ) : null}
            </ButtonRow>
            <div role="alert">{photoProblem ? <FieldError>{photoProblem}</FieldError> : null}</div>
          </div>
        </div>
      </Section>

      <FormProblem problem={checked.problem} onRetry={checked.retry} retrying={checked.pending} />

      <ButtonRow>
        <Button type="submit" size="lg" icon={Check} busy={checked.pending}>
          {adding ? t("companies.form.saveAdd") : t("companies.form.saveEdit")}
        </Button>
        <AreaLink href={backHref} variant="secondary">
          {t("companies.form.cancel")}
        </AreaLink>
      </ButtonRow>
    </form>
  );
}
