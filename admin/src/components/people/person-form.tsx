"use client";

import { Camera, Check, FileText, Trash2, Upload, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Checkbox, DateField, FieldError, PasswordField, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/lib/action-result";
import type { Choice, PersonEditValues } from "@/lib/people/person-details";
import {
  DOCUMENT_TYPES,
  DOCUMENTS_MAX,
  DOCUMENTS_MAX_BYTES,
  NAME_MAX,
  NOTES_MAX,
  personFormSchema,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  WEEK_OFF_MAX,
  type PersonKind,
} from "@/lib/people/person-form";
import { useServerForm } from "@/lib/use-server-form";
import { addEmployee, addSupervisor, editEmployee, editSupervisor, getPersonUploadTargets } from "@/server/actions/people-employees";

import { PeopleLink } from "./parts";
import { PlaceFields, placeNames, type PlaceState } from "./place-fields";

const PHOTO_WIDTH = 256;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

type Photo = { kind: "keep" } | { kind: "remove" } | { kind: "new"; blob: Blob; preview: string };
type NewFile = { key: string; file: File };

/** At most 256 pixels wide, JPEG, like the old portal. Falls back to the picture as chosen. */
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
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return blob ?? file;
  } catch {
    return file;
  }
}

const sizeText = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export type PersonFormChoices = {
  types: Choice[];
  sites: (Choice & { active: boolean })[];
  policies: Choice[];
  countries: Choice[];
  nationalities: Choice[];
};

/**
 * Add or edit an employee or a site supervisor on one page in three numbered parts (Person, Work,
 * Papers and address) with one Save. The rules are the server's (see person-form.ts); the photo and
 * new papers are uploaded first (upload address → browser → save), as in the old portal.
 */
export function PersonForm({
  kind,
  person,
  choices,
  places,
  today,
  backHref,
  photoUrl,
  documentUrls,
}: {
  kind: PersonKind;
  /** Absent when adding. */
  person?: PersonEditValues;
  choices: PersonFormChoices;
  /** The stored places' lists (edit). */
  places: { permanent: PlaceState; present: PlaceState };
  /** The company's day (YYYY-MM-DD), for the date of birth. */
  today: string;
  backHref: string;
  photoUrl: string | null;
  /** Addresses of stored papers, by id. */
  documentUrls: Record<string, string>;
}) {
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const adding = !person;
  const schema = useMemo(() => personFormSchema(kind, adding ? "add" : "edit", today), [kind, adding, today]);
  const form = useServerForm(schema);
  const formElement = useRef<HTMLFormElement>(null);
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState<Photo>({ kind: "keep" });
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<NewFile[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [weekOff, setWeekOff] = useState<number[]>(person?.weekOffDays ?? []);
  const [siteIds, setSiteIds] = useState<string[]>(person?.siteIds ?? []);
  const [permanent, setPermanent] = useState<PlaceState>(places.permanent);
  const [present, setPresent] = useState<PlaceState>(places.present);
  const [same, setSame] = useState(person?.presentSame ?? false);
  const weekHidden = useRef<HTMLInputElement>(null);
  const sitesHidden = useRef<HTMLInputElement>(null);
  const words = kind === "employee" ? "employee" : "supervisor";
  const lockedPolicy = !adding && Boolean(person?.leavePolicyId) && kind === "employee";

  /** Writes a chosen list into its hidden field at once, so the form's own check reads it. */
  const recheck = (input: HTMLInputElement | null, value: string) => {
    if (!input) return;
    input.value = value;
    const element = formElement.current;
    if (element) form.handleChange({ currentTarget: element, target: input } as unknown as FormEvent<HTMLFormElement>);
  };

  const storedDocuments = (person?.documents ?? []).filter((file) => !removed.includes(file.id));
  const sitesShown = choices.sites.filter((site) => site.active || siteIds.includes(site.value) || person?.siteId === site.value);
  const missingSites = (person?.sites ?? []).filter((site) => !choices.sites.some((choice) => choice.value === site.id));

  const choosePhoto = async (file: File) => {
    setPhotoProblem(null);
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return setPhotoProblem(t("companyPeople.form.errors.fileType"));
    if (file.size > PHOTO_MAX_BYTES) return setPhotoProblem(t("companyPeople.form.errors.fileSize"));
    const blob = await shrinkPhoto(file);
    setPhoto({ kind: "new", blob, preview: URL.createObjectURL(blob) });
  };

  const chooseFiles = (list: FileList) => {
    setFileProblem(null);
    const chosen = Array.from(list);
    const all = [...files.map((entry) => entry.file), ...chosen];
    if (storedDocuments.length + all.length > DOCUMENTS_MAX) return setFileProblem(t("companyPeople.form.errors.fileCount", { count: DOCUMENTS_MAX }));
    if (chosen.some((file) => !(DOCUMENT_TYPES as readonly string[]).includes(file.type))) return setFileProblem(t("companyPeople.form.errors.fileType"));
    if (all.reduce((total, file) => total + file.size, 0) > DOCUMENTS_MAX_BYTES) return setFileProblem(t("companyPeople.form.errors.fileSize"));
    setFiles((current) => [...current, ...chosen.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))]);
  };

  /** Puts the files on the storage; the keys, or a failed result to show. */
  const upload = async (): Promise<
    { ok: true; photo: string | null | undefined; documents: { name: string; path: string; type: string; size: number }[] } | { ok: false; result: ActionResult }
  > => {
    const sending = [
      ...(photo.kind === "new" ? [{ folder: "profile", blob: photo.blob, name: "photo.jpg", type: photo.blob.type || "image/jpeg" }] : []),
      ...files.map((entry) => ({ folder: "document", blob: entry.file as Blob, name: entry.file.name, type: entry.file.type })),
    ];
    if (sending.length === 0) return { ok: true, photo: photo.kind === "remove" ? null : undefined, documents: [] };
    const targets = await getPersonUploadTargets({
      files: sending.map((entry) => ({ folder: entry.folder, fileType: entry.type, fileSize: entry.blob.size, fileName: entry.name })),
    });
    if (!targets.ok) return { ok: false, result: targets };
    const sent = await Promise.all(
      sending.map((entry, index) =>
        fetch(targets.data[index]!.url, { method: "PUT", body: entry.blob, headers: { "Content-Type": entry.type } })
          .then((response) => response.ok)
          .catch(() => false),
      ),
    );
    if (sent.some((done) => !done)) {
      return { ok: false, result: { ok: false, error: { kind: "message", message: t("companyPeople.form.errors.uploadFailed") } } };
    }
    const keys = sending.map((entry, index) => ({ ...entry, key: targets.data[index]!.fileKey }));
    return {
      ok: true,
      photo: photo.kind === "new" ? keys[0]!.key : photo.kind === "remove" ? null : undefined,
      documents: keys
        .filter((entry) => entry.folder === "document")
        .map((entry) => ({ name: entry.name, path: entry.key, type: entry.type, size: entry.blob.size })),
    };
  };

  const onSubmit = form.submit(
    async (values) => {
      const uploaded = await upload();
      if (!uploaded.ok) return uploaded.result;
      const names = placeNames(permanent, choices.countries);
      const presentNames = placeNames(present, choices.countries);
      const input = {
        id: person?.id,
        values,
        ...(uploaded.photo === undefined ? {} : { photo: uploaded.photo }),
        documents: uploaded.documents,
        removeDocuments: removed,
        places: {
          ...names,
          presentCountry: presentNames.country,
          presentState: presentNames.state,
          presentCity: presentNames.city,
        },
      };
      if (kind === "employee") return adding ? addEmployee(input) : editEmployee(input);
      return adding ? addSupervisor(input) : editSupervisor(input);
    },
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  const shownPhoto = photo.kind === "new" ? photo.preview : photo.kind === "remove" ? null : photoUrl;
  const steps = [
    { id: "person", label: t("companyPeople.form.steps.person") },
    { id: "work", label: t("companyPeople.form.steps.work") },
    { id: "papers", label: t("companyPeople.form.steps.papers") },
  ];
  const err = form.fieldError;

  return (
    <form ref={formElement} noValidate onSubmit={onSubmit} onChange={form.handleChange} className="flex flex-col gap-6">
      <nav aria-label={t("companyPeople.form.stepsLabel")}>
        <ol className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {steps.map((step, index) => (
            <li key={step.id}>
              <a
                href={`#${step.id}`}
                className="flex min-h-control-md items-center gap-3 rounded-control border border-outline bg-surface px-4 text-body font-medium text-fg hover:bg-surface-muted focus-visible:outline-2"
              >
                <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-pill bg-brand text-caption font-bold text-on-brand">
                  {formatNumber(index + 1)}
                </span>
                {step.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <p className="text-body text-fg-muted">{t("companyPeople.form.requiredNote")}</p>

      {/* 1. Person */}
      <Section id="person" title={`${formatNumber(1)}. ${steps[0]!.label}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-card border border-outline bg-surface-muted">
            {shownPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview or a stored photo
              <img src={shownPhoto} alt={t("companyPeople.form.photoAlt")} className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-caption text-fg-muted">
                <UserRound aria-hidden="true" className="size-8" />
                {t("companyPeople.form.noPhoto")}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-label font-medium text-fg">{t("companyPeople.form.photo")}</p>
            <p className="text-caption text-fg-muted">{t("companyPeople.form.photoHelp")}</p>
            <input
              ref={photoInput}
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
              <Button type="button" variant="secondary" size="md" icon={Camera} onClick={() => photoInput.current?.click()}>
                {shownPhoto ? t("companyPeople.form.changePhoto") : t("companyPeople.form.addPhoto")}
              </Button>
              {shownPhoto ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  icon={Trash2}
                  onClick={() => {
                    setPhotoProblem(null);
                    setPhoto(photoUrl ? { kind: "remove" } : { kind: "keep" });
                  }}
                >
                  {t("companyPeople.form.removePhoto")}
                </Button>
              ) : null}
            </ButtonRow>
            <div role="alert">{photoProblem ? <FieldError>{photoProblem}</FieldError> : null}</div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            name="name"
            label={t("companyPeople.form.name")}
            help={t("companyPeople.form.nameHelp")}
            error={err("name")}
            defaultValue={person?.name}
            maxLength={NAME_MAX + 10}
            autoComplete="off"
            autoFocus={adding}
          />
          <TextField
            name="email"
            type="email"
            dir="ltr"
            optional
            label={t("companyPeople.form.email")}
            help={t("companyPeople.form.contactHelp")}
            error={err("email")}
            defaultValue={person?.email}
            autoComplete="off"
          />
        </div>
        <MobileFields
          label={t("companyPeople.form.mobile")}
          dialError={err("dial")}
          mobileError={err("mobile")}
          defaultDial={person?.dial}
          defaultDigits={person?.digits}
        />
        {adding ? (
          <div className="flex max-w-xl flex-col gap-3">
            <PasswordField
              name="password"
              label={t("companyPeople.form.password")}
              help={t(`companyPeople.form.${words}.passwordHelp`)}
              error={err("password")}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <PasswordChecklist value={password} />
          </div>
        ) : null}
        <RadioGroup
          name="gender"
          legend={t("companies.employee.gender")}
          error={err("gender")}
          defaultValue={person?.gender || undefined}
          options={[
            { value: "male", label: t("companies.employee.genders.male") },
            { value: "female", label: t("companies.employee.genders.female") },
            { value: "other", label: t("companies.employee.genders.another") },
          ]}
        />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <DateField
            name="dateOfBirth"
            label={t("companies.employee.dateOfBirth")}
            help={t("companyPeople.form.birthHelp")}
            error={err("dateOfBirth")}
            defaultValue={person?.dateOfBirth}
            max={today}
          />
          <Select
            name="nationality"
            label={t("companies.employee.nationality")}
            error={err("nationality")}
            defaultValue={person?.nationalityId ?? ""}
            options={[{ value: "", label: t("companyPeople.form.choose") }, ...choices.nationalities]}
          />
          <TextField
            name="height"
            optional
            inputMode="decimal"
            label={t("companyPeople.form.height")}
            help={t("companyPeople.form.heightHelp")}
            error={err("height")}
            defaultValue={person?.height}
          />
          <TextField
            name="weight"
            optional
            inputMode="decimal"
            label={t("companyPeople.form.weight")}
            help={t("companyPeople.form.weightHelp")}
            error={err("weight")}
            defaultValue={person?.weight}
          />
        </div>
      </Section>

      {/* 2. Work */}
      <Section id="work" title={`${formatNumber(2)}. ${steps[1]!.label}`}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            name="number"
            dir="ltr"
            optional={!(kind === "employee" && !adding)}
            label={t(`companyPeople.form.${words}.number`)}
            help={t("companyPeople.form.numberHelp")}
            error={err("number")}
            defaultValue={person?.number}
            autoComplete="off"
          />
          {kind === "employee" ? (
            <Select
              name="guardType"
              label={t("companies.employee.type")}
              error={err("guardType")}
              defaultValue={person?.guardTypeId ?? ""}
              options={[{ value: "", label: t("companyPeople.form.choose") }, ...choices.types]}
            />
          ) : null}
          {kind === "employee" ? (
            <Select
              name="siteId"
              optional
              label={t("companies.employee.site")}
              help={t("companyPeople.form.siteHelp")}
              error={err("siteId")}
              defaultValue={person?.siteId ?? ""}
              options={[{ value: "", label: t("companyPeople.form.noSite") }, ...sitesShown.map(({ value, label }) => ({ value, label }))]}
            />
          ) : null}
          {lockedPolicy ? (
            <div className="flex flex-col gap-2">
              <input type="hidden" name="leavePolicyId" value={person?.leavePolicyId ?? ""} />
              <p className="text-label font-medium text-fg">{t("companies.employee.leavePolicy")}</p>
              <p className="text-body text-fg">{person?.leavePolicyName || t("companies.employee.noLeavePolicy")}</p>
              <p className="text-caption text-fg-muted">{t("companyPeople.form.policyLocked")}</p>
            </div>
          ) : (
            <Select
              name="leavePolicyId"
              label={t("companies.employee.leavePolicy")}
              help={t(`companyPeople.form.${words}.policyHelp`)}
              error={err("leavePolicyId")}
              defaultValue={person?.leavePolicyId ?? ""}
              options={[{ value: "", label: t("companyPeople.form.choose") }, ...choices.policies]}
            />
          )}
          <DateField name="joinDate" label={t("companies.employee.joined")} error={err("joinDate")} defaultValue={person?.joinDate} />
        </div>

        {kind === "supervisor" ? (
          <fieldset
            name="siteIds"
            tabIndex={-1}
            aria-invalid={err("siteIds") ? true : undefined}
            className="flex flex-col gap-2 outline-none"
          >
            <legend className="mb-2 text-label font-medium text-fg">{t("companyPeople.form.sites")}</legend>
            <p className="text-caption text-fg-muted">{t("companyPeople.form.sitesHelp")}</p>
            <input ref={sitesHidden} type="hidden" name="siteIds" value={siteIds.join(",")} />
            {sitesShown.length === 0 && missingSites.length === 0 ? (
              <Notice>{t("companyPeople.form.noSites")}</Notice>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
                {[...sitesShown, ...missingSites.map((site) => ({ value: site.id, label: site.name, active: false }))].map((site) => (
                  <Checkbox
                    key={site.value}
                    label={site.active ? site.label : `${site.label} (${t("companyPeople.status.off")})`}
                    checked={siteIds.includes(site.value)}
                    onChange={(event) => {
                      const next = event.target.checked ? [...siteIds, site.value] : siteIds.filter((entry) => entry !== site.value);
                      setSiteIds(next);
                      recheck(sitesHidden.current, next.join(","));
                    }}
                  />
                ))}
              </div>
            )}
            <FieldError>{err("siteIds")}</FieldError>
          </fieldset>
        ) : null}

        <fieldset name="weekOffDays" tabIndex={-1} className="flex flex-col gap-2 outline-none">
          <legend className="mb-2 text-label font-medium text-fg">{t("companies.employee.weekOff")}</legend>
          <p className="text-caption text-fg-muted">{t("companyPeople.form.weekOffHelp", { count: WEEK_OFF_MAX })}</p>
          <input ref={weekHidden} type="hidden" name="weekOffDays" value={weekOff.join(",")} />
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
            {WEEKDAYS.map((day) => (
              <Checkbox
                key={day}
                label={t(`companies.weekdays.${day}`)}
                checked={weekOff.includes(day)}
                onChange={(event) => {
                  const next = event.target.checked ? [...weekOff, day].sort() : weekOff.filter((entry) => entry !== day);
                  setWeekOff(next);
                  recheck(weekHidden.current, next.join(","));
                }}
              />
            ))}
          </div>
          <FieldError>{err("weekOffDays")}</FieldError>
        </fieldset>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            name="qualification"
            optional
            label={t("companies.employee.qualification")}
            error={err("qualification")}
            defaultValue={person?.qualification}
          />
          <TextField
            name="experience"
            optional
            inputMode="decimal"
            label={t("companyPeople.form.experience")}
            help={t("companyPeople.form.experienceHelp")}
            error={err("experience")}
            defaultValue={person?.experience}
          />
        </div>
        {kind === "employee" ? (
          <RadioGroup
            name="assetReturn"
            legend={t("companyPeople.form.assetReturn")}
            help={t("companyPeople.form.assetReturnHelp")}
            error={err("assetReturn")}
            defaultValue={person?.assetReturn ?? ""}
            options={[
              { value: "", label: t("companyPeople.form.assetCompany") },
              { value: "yes", label: t("companyPeople.form.assetYes") },
              { value: "no", label: t("companyPeople.form.assetNo") },
            ]}
          />
        ) : null}
        <TextArea
          name="notes"
          optional
          label={t("companies.employee.notesTitle")}
          help={t("companyPeople.form.notesHelp", { count: NOTES_MAX })}
          error={err("notes")}
          defaultValue={person?.notes}
          maxLength={NOTES_MAX + 20}
        />
      </Section>

      {/* 3. Papers and address */}
      <Section id="papers" title={`${formatNumber(3)}. ${steps[2]!.label}`} description={t("companyPeople.form.papersHelp")}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField
            name="civilId"
            dir="ltr"
            inputMode="numeric"
            optional
            label={t("companies.employee.civilId")}
            help={t("companyPeople.form.civilIdHelp")}
            error={err("civilId")}
            defaultValue={person?.civilId}
            autoComplete="off"
          />
          <DateField name="civilIdExpiry" optional label={t("companies.employee.civilIdExpiry")} error={err("civilIdExpiry")} defaultValue={person?.civilIdExpiry} />
          <TextField
            name="passportNumber"
            dir="ltr"
            optional
            label={t("companies.employee.passport")}
            help={t("companyPeople.form.passportHelp")}
            error={err("passportNumber")}
            defaultValue={person?.passportNumber}
            autoComplete="off"
          />
          <DateField name="passportExpiry" optional label={t("companies.employee.passportExpiry")} error={err("passportExpiry")} defaultValue={person?.passportExpiry} />
          <TextField
            name="licence"
            dir="ltr"
            optional
            label={t("companies.employee.licence")}
            help={t("companyPeople.form.licenceHelp")}
            error={err("licence")}
            defaultValue={person?.licence}
            autoComplete="off"
          />
          <DateField name="licenceExpiry" optional label={t("companies.employee.licenceExpiry")} error={err("licenceExpiry")} defaultValue={person?.licenceExpiry} />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-label font-medium text-fg">{t("companies.employee.files")}</p>
          <p className="text-caption text-fg-muted">{t("companyPeople.form.filesHelp", { count: DOCUMENTS_MAX })}</p>
          {storedDocuments.length + files.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {storedDocuments.map((file, index) => (
                <li key={file.id || file.url} className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-outline px-4 py-2">
                  <span className="flex min-w-0 items-center gap-2 text-body break-words text-fg">
                    <FileText aria-hidden="true" className="size-5 shrink-0" />
                    {documentUrls[file.id] ? (
                      <a href={documentUrls[file.id]} target="_blank" rel="noopener noreferrer" className="underline">
                        {file.name || t("companies.employee.file", { number: index + 1 })}
                      </a>
                    ) : (
                      file.name || t("companies.employee.file", { number: index + 1 })
                    )}
                  </span>
                  {file.id ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      icon={Trash2}
                      aria-label={`${t("companyPeople.form.removeFile")}: ${file.name}`}
                      onClick={() => setRemoved((current) => [...current, file.id])}
                    >
                      {t("companyPeople.form.removeFile")}
                    </Button>
                  ) : null}
                </li>
              ))}
              {files.map((entry) => (
                <li key={entry.key} className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-outline px-4 py-2">
                  <span className="flex min-w-0 items-center gap-2 text-body break-words text-fg">
                    <FileText aria-hidden="true" className="size-5 shrink-0" />
                    {entry.file.name} <span className="text-caption text-fg-muted">({sizeText(entry.file.size)})</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    icon={Trash2}
                    aria-label={`${t("companyPeople.form.removeFile")}: ${entry.file.name}`}
                    onClick={() => setFiles((current) => current.filter((item) => item.key !== entry.key))}
                  >
                    {t("companyPeople.form.removeFile")}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={DOCUMENT_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const list = event.target.files;
              if (list && list.length > 0) chooseFiles(list);
              event.target.value = "";
            }}
          />
          <Button type="button" variant="secondary" size="md" icon={Upload} className="self-start" onClick={() => fileInput.current?.click()}>
            {t("companyPeople.form.addFiles")}
          </Button>
          <div role="alert">{fileProblem ? <FieldError>{fileProblem}</FieldError> : null}</div>
        </div>

        <div className="flex flex-col gap-5 border-t border-outline pt-5">
          <h3 className="text-body font-semibold text-fg">{t("companies.employee.permanentAddress")}</h3>
          <TextField
            name="address"
            label={t("companies.employee.address")}
            error={err("address")}
            defaultValue={person?.address}
            autoComplete="off"
          />
          <PlaceFields
            names={{ country: "countryId", state: "stateId", city: "cityId" }}
            countries={choices.countries}
            value={permanent}
            onChange={setPermanent}
            errors={{ country: err("countryId"), state: err("stateId"), city: err("cityId") }}
          />
        </div>

        <div className="flex flex-col gap-5 border-t border-outline pt-5">
          <h3 className="text-body font-semibold text-fg">{t("companies.employee.presentAddress")}</h3>
          <Checkbox
            name="presentSame"
            label={t("companyPeople.form.presentSame")}
            checked={same}
            onChange={(event) => setSame(event.target.checked)}
          />
          <div className={cn("flex flex-col gap-5", same && "hidden")}>
            <TextField
              name="presentAddress"
              optional
              label={t("companies.employee.address")}
              error={err("presentAddress")}
              defaultValue={person?.presentAddress}
              autoComplete="off"
              disabled={same}
            />
            <PlaceFields
              names={{ country: "presentCountryId", state: "presentStateId", city: "presentCityId" }}
              countries={choices.countries}
              value={present}
              onChange={setPresent}
              errors={{ country: err("presentCountryId"), state: err("presentStateId"), city: err("presentCityId") }}
              countryOptional
            />
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField name="presentStreet" optional label={t("companyPeople.form.street")} error={err("presentStreet")} defaultValue={person?.presentStreet} />
            <TextField name="presentZip" optional dir="ltr" label={t("companyPeople.form.zip")} error={err("presentZip")} defaultValue={person?.presentZip} />
          </div>
        </div>
      </Section>

      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t border-outline bg-surface/95 px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-end sm:rounded-card sm:border">
        <PeopleLink href={backHref} variant="secondary">
          {t("common.cancel")}
        </PeopleLink>
        <Button type="submit" size="lg" icon={Check} busy={form.pending}>
          {adding ? t(`companyPeople.form.${words}.save`) : t("companyPeople.form.saveChanges")}
        </Button>
      </div>
    </form>
  );
}
