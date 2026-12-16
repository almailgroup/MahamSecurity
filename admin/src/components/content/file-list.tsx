"use client";

import { ExternalLink, FileText, Paperclip } from "lucide-react";

import { useI18n } from "@/i18n/client";
import { formatSize, isImageType } from "@/lib/content/files";

import type { FormFile } from "./attachments-field";

/** Saved attachments, each opening in a new tab. */
export function FileList({ files }: { files: FormFile[] }) {
  const { t, formatNumber } = useI18n();
  if (files.length === 0) return <p className="text-body text-fg-muted">{t("content.files.none")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {files.map((file) => {
        const size = file.size ? formatSize(file.size, formatNumber) : null;
        return (
          <li key={file.key} className="flex items-center gap-3 rounded-control border border-outline bg-surface p-2 ps-3">
            {file.preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- files are on the storage, not optimised
              <img src={file.preview} alt="" className="size-12 flex-none rounded object-cover" />
            ) : (
              <span className="flex size-12 flex-none items-center justify-center rounded bg-surface-muted text-fg-muted">
                {isImageType(file.type) ? <Paperclip aria-hidden="true" className="size-5" /> : <FileText aria-hidden="true" className="size-5" />}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              {file.href ? (
                <a
                  href={file.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 font-medium text-fg underline underline-offset-4"
                  aria-label={t("content.files.open", { name: file.name })}
                >
                  <bdi className="truncate">{file.name}</bdi>
                  <ExternalLink aria-hidden="true" className="size-4 flex-none" />
                </a>
              ) : (
                <bdi className="truncate font-medium text-fg">{file.name}</bdi>
              )}
              {size ? (
                <span className="text-caption text-fg-muted">
                  {size.unit === "mb" ? t("content.files.sizeMb", { size: size.value }) : t("content.files.sizeKb", { size: size.value })}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
