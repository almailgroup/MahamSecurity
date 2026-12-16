"use client";

import { FileText, Paperclip, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { AttachmentTray } from "@/components/comms/attachment-tray";
import { useAttachments } from "@/components/comms/use-attachments";
import { Button, IconButton } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionError } from "@/lib/action-result";
import { checkValues } from "@/lib/form-check";
import { acceptFor, fileUrl } from "@/lib/media/files";
import { DESCRIPTION_MAX, FILES_MAX, noteSchema, TITLE_MAX, type Note, type NoteFile } from "@/lib/notes/notes";
import { goToSignIn } from "@/lib/use-server-form";
import { saveNote } from "@/server/actions/notes";
import { useToast } from "@/components/ui/toast";

/** Add a note, or change your own: title, text and up to five pictures or PDF files. */
export function NoteForm({
  note,
  imageBase,
  onDone,
  onCancel,
}: {
  note: Note | null;
  imageBase: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [title, setTitle] = useState(note?.title ?? "");
  const [description, setDescription] = useState(note?.description ?? "");
  const [kept, setKept] = useState<NoteFile[]>(note?.files ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [saving, startSaving] = useTransition();
  const files = useAttachments("notes");
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const save = () => {
    if (files.uploading) return toast.error(t("comms.files.waitForUpload"));
    if (files.failed) return toast.error(t("comms.files.removeFailed"));
    const added = files.items
      .filter((item) => item.state === "ready" && item.key)
      .map((item) => ({ name: item.name, key: item.key as string, type: item.kind === "pdf" ? "application/pdf" : "image", size: item.size }));
    const values = { title, description, files: [...kept, ...added] };
    const checked = checkValues(noteSchema, values);
    if (!checked.ok) {
      const next: Record<string, string> = {};
      for (const [field, key] of Object.entries(checked.errors)) if (key) next[field] = t(key);
      setErrors(next);
      if (next.title) titleRef.current?.focus();
      else if (next.description) descriptionRef.current?.focus();
      else if (next.files) toast.error(next.files);
      return;
    }
    setProblem(null);
    startSaving(async () => {
      const result = await saveNote({ noteId: note?.id, ...checked.data });
      if (result.ok) {
        if (result.message) toast.success(result.message);
        files.clear();
        onDone();
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") {
        setErrors(result.error.fields);
        if (result.error.fields.title) titleRef.current?.focus();
        else if (result.error.fields.description) descriptionRef.current?.focus();
        return;
      }
      setProblem(result.error);
    });
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <TextField
        ref={titleRef}
        label={t("notes.form.title")}
        help={t("notes.form.titleHelp", { max: TITLE_MAX })}
        value={title}
        maxLength={TITLE_MAX + 50}
        error={errors.title}
        onChange={(event) => {
          setTitle(event.target.value);
          setErrors((current) => ({ ...current, title: "" }));
        }}
      />
      <TextArea
        ref={descriptionRef}
        label={t("notes.form.description")}
        help={t("notes.form.descriptionHelp", { count: description.trim().length, max: DESCRIPTION_MAX })}
        value={description}
        rows={5}
        maxLength={DESCRIPTION_MAX + 100}
        error={errors.description}
        onChange={(event) => {
          setDescription(event.target.value);
          setErrors((current) => ({ ...current, description: "" }));
        }}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="text-label font-semibold text-fg">
          {t("notes.form.files")} <span className="font-normal text-fg-muted">{t("common.optional")}</span>
        </legend>
        <p className="text-caption text-fg-muted">{t("comms.files.notesLimits")}</p>
        {kept.length > 0 ? (
          <ul className="flex flex-wrap gap-3">
            {kept.map((file) => (
              <li key={file.key} className="flex max-w-full items-center gap-3 rounded-control border border-outline bg-surface p-2 ps-3">
                <FileText aria-hidden="true" className="size-6 flex-none text-fg" />
                <a
                  href={fileUrl(imageBase, file.key) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="auto"
                  className="max-w-56 truncate text-label font-medium text-fg underline decoration-2 underline-offset-4"
                >
                  {file.name}
                </a>
                <IconButton icon={X} label={t("comms.files.remove", { name: file.name })} onClick={() => setKept((current) => current.filter((entry) => entry.key !== file.key))} />
              </li>
            ))}
          </ul>
        ) : null}
        <AttachmentTray items={files.items} onRemove={files.remove} />
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          accept={acceptFor("notes")}
          onChange={(event) => {
            const picked = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (kept.length + files.items.length + picked.length > FILES_MAX) {
              toast.error(t("comms.files.tooMany", { count: FILES_MAX }));
              return;
            }
            void files.add(picked);
          }}
        />
        <div>
          <Button variant="secondary" size="md" icon={Paperclip} onClick={() => picker.current?.click()}>
            {t("comms.files.attach")}
          </Button>
        </div>
      </fieldset>
      {problem ? <Notice kind="error">{errorText(problem, t)}</Notice> : null}
      <ButtonRow stack="always">
        <Button type="submit" variant="primary" size="lg" busy={saving}>
          {note ? t("notes.form.save") : t("notes.form.add")}
        </Button>
        <Button variant="secondary" size="lg" onClick={onCancel} disabled={saving}>
          {t("common.cancel")}
        </Button>
      </ButtonRow>
    </form>
  );
}
