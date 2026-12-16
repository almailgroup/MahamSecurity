"use client";

import { FileText, Paperclip, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHelp } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/lib/action-result";
import {
  checkNewFiles,
  cleanFileName,
  fileType,
  FILE_ACCEPT,
  formatSize,
  isImageType,
  MAX_FILES,
  type StoredFile,
} from "@/lib/content/files";
import type { PostKind } from "@/lib/content/posts";
import { goToSignIn } from "@/lib/use-server-form";
import { attachmentAddress, attachmentThumbnail } from "@/server/actions/content";

/** A file in the form: stored already, with its address when the page knows it. */
export type FormFile = StoredFile & { href?: string | null; preview?: string | null };

/**
 * Up to five attachments (PNG, JPG, WebP or PDF, 5 MB each). Each new file goes straight to
 * storage (upload address from the server → the browser sends the file → thumbnail for pictures);
 * the form saves only the storage keys.
 */
export function AttachmentsField({
  area,
  files,
  onChange,
  onBusyChange,
}: {
  area: PostKind | "email";
  files: FormFile[];
  onChange: (files: FormFile[]) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { t, locale, formatNumber } = useI18n();
  const auto = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const latest = useRef(files);
  useEffect(() => {
    latest.current = files;
  });

  const size = (bytes: number) => {
    if (!bytes) return "";
    const { value, unit } = formatSize(bytes, formatNumber);
    return unit === "mb" ? t("content.files.sizeMb", { size: value }) : t("content.files.sizeKb", { size: value });
  };

  const upload = async (file: File): Promise<FormFile | null> => {
    const name = cleanFileName(file.name);
    const type = fileType(name, file.type);
    setUploading(name);
    const address = await attachmentAddress({
      area: area === "email" ? "email" : undefined,
      kind: area === "email" ? undefined : area,
      name,
      type,
      size: file.size,
    });
    if (!address.ok) {
      if (address.error.kind === "signedOut") goToSignIn(locale);
      setProblem(errorText(address.error, t));
      return null;
    }
    try {
      const sent = await fetch(address.data.url, { method: "PUT", headers: { "Content-Type": type }, body: file });
      if (!sent.ok) throw new Error(String(sent.status));
    } catch {
      setProblem(t("content.files.failed", { name }));
      return null;
    }
    const thumb = isImageType(type) ? await attachmentThumbnail({ key: address.data.key, type }) : null;
    return {
      key: address.data.key,
      name,
      type,
      size: file.size,
      thumbnail: thumb?.ok ? thumb.data.thumbnail : "",
      href: null,
      preview: null,
    };
  };

  const add = async (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (chosen.length === 0) return;
    setProblem("");
    const issue = checkNewFiles(
      latest.current.length,
      chosen.map((file) => ({ name: file.name, type: fileType(file.name, file.type), size: file.size })),
    );
    if (issue) {
      setProblem(t(`content.files.${issue}`, { max: MAX_FILES }));
      return;
    }
    onBusyChange?.(true);
    try {
      for (const file of chosen) {
        const stored = await upload(file);
        if (!stored) break;
        const next = [...latest.current, stored];
        latest.current = next;
        onChange(next);
      }
    } finally {
      setUploading(null);
      onBusyChange?.(false);
    }
  };

  const remove = (key: string) => onChange(files.filter((file) => file.key !== key));

  return (
    <div className="flex flex-col gap-2">
      {/* The section around it already says "Attachments" as its heading. */}
      <p id={`${auto}-label`} className="sr-only">
        {t("content.files.label")}
      </p>
      <FieldHelp id={`${auto}-help`}>
        {t("content.files.help", { max: MAX_FILES })} {t("common.optional")}
      </FieldHelp>
      {files.length > 0 ? (
        <ul aria-labelledby={`${auto}-label`} className="flex flex-col gap-2">
          {files.map((file) => (
            <li
              key={file.key}
              className="flex items-center gap-3 rounded-control border border-outline bg-surface p-2 ps-3"
            >
              {file.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- files are on the storage, not optimised
                <img src={file.preview} alt="" className="size-12 flex-none rounded object-cover" />
              ) : (
                <span className="flex size-12 flex-none items-center justify-center rounded bg-surface-muted text-fg-muted">
                  {isImageType(file.type) ? (
                    <Paperclip aria-hidden="true" className="size-5" />
                  ) : (
                    <FileText aria-hidden="true" className="size-5" />
                  )}
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                {file.href ? (
                  <a
                    href={file.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate font-medium text-fg underline underline-offset-4"
                    aria-label={t("content.files.open", { name: file.name })}
                  >
                    <bdi>{file.name}</bdi>
                  </a>
                ) : (
                  <bdi className="truncate font-medium text-fg">{file.name}</bdi>
                )}
                <span className="text-caption text-fg-muted">{size(file.size)}</span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="md"
                icon={Trash2}
                aria-label={t("content.files.remove", { name: file.name })}
                onClick={() => remove(file.key)}
              >
                {t("common.delete")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        id={`${auto}-input`}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void add(event.target.files)}
      />
      <div>
        <Button
          type="button"
          variant="secondary"
          size="md"
          icon={Paperclip}
          busy={uploading !== null}
          aria-describedby={`${auto}-help`}
          onClick={() => {
            if (files.length >= MAX_FILES) {
              setProblem(t("content.files.tooMany", { max: MAX_FILES }));
              return;
            }
            input.current?.click();
          }}
        >
          {uploading ? t("content.files.uploading", { name: uploading }) : t("content.files.add")}
        </Button>
      </div>
      <FieldError>{problem || undefined}</FieldError>
    </div>
  );
}
