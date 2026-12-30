"use client";

import { ExternalLink, FileText, ImageIcon, Paperclip, Plus, Trash2, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { useFreshOnReturn } from "@/components/realtime/fresh-on-return";
import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHelp } from "@/components/ui/fields";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { acceptFor, checkUploads, uploadRules, uploadType, type OpsFile, type UploadedFile, type UploadPlace } from "@/lib/ops/common";
import { goToSignIn } from "@/lib/use-server-form";
import { getOpsUploadTargets } from "@/server/actions/ops-files";

/** A status as words with a coloured dot. */
export function OpsStatus({ tone, label, text }: { tone: StatusTone } & ({ label: MessageKey; text?: never } | { text: string; label?: never })) {
  const { t } = useI18n();
  return <StatusBadge tone={tone}>{label ? t(label) : text}</StatusBadge>;
}

/**
 * Reads the page again when a notification of one of these types arrives (another person acted),
 * and when the page comes back from the browser's memory (`serverData`: what the page got from the server).
 */
export function useRefreshOn(types: readonly number[], serverData: object) {
  const router = useRouter();
  useFreshOnReturn(serverData);
  useRealtimeEvent("notification", (payload) => {
    const type = Number((payload as { data?: { notificationType?: unknown } } | null)?.data?.notificationType);
    if (types.includes(type)) router.refresh();
  });
}

const sizeText = (bytes: number, t: ReturnType<typeof useI18n>["t"], formatNumber: ReturnType<typeof useI18n>["formatNumber"]) =>
  bytes >= 1024 * 1024
    ? t("ops.files.sizeMb", { size: formatNumber(Math.round((bytes / (1024 * 1024)) * 10) / 10) })
    : t("ops.files.sizeKb", { size: formatNumber(Math.max(1, Math.round(bytes / 1024))) });

function FileIcon({ shape }: { shape: OpsFile["shape"] }) {
  const Icon = shape === "image" ? ImageIcon : shape === "video" ? Video : shape === "pdf" || shape === "document" ? FileText : Paperclip;
  return <Icon aria-hidden="true" className="size-5" />;
}

/** Stored files, each opening in a new tab; pictures with a small preview. */
export function FileLinks({ files, empty }: { files: OpsFile[]; empty?: string }) {
  const { t, formatNumber } = useI18n();
  if (files.length === 0) return <p className="text-body text-fg-muted">{empty ?? t("ops.files.none")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-3 rounded-control border border-outline bg-surface p-2 ps-3">
          {file.shape === "image" && file.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- files are on the storage, any size
            <img src={file.url} alt="" className="size-12 flex-none rounded object-cover" loading="lazy" />
          ) : (
            <span className="flex size-12 flex-none items-center justify-center rounded bg-surface-muted text-fg-muted">
              <FileIcon shape={file.shape} />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            {file.url ? (
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-body font-medium text-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                aria-label={t("ops.files.open", { name: file.name })}
              >
                <bdi className="truncate">{file.name}</bdi>
                <ExternalLink aria-hidden="true" className="size-4 flex-none rtl:-scale-x-100" />
              </a>
            ) : (
              <bdi className="truncate text-body font-medium text-fg">{file.name}</bdi>
            )}
            {file.size ? <span className="text-caption text-fg-muted">{sizeText(file.size, t, formatNumber)}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Held = { id: string; name: string; key: string; type: string; size: number; shape: OpsFile["shape"]; url: string | null; state: "ready" | "uploading" | "failed"; existing: boolean };

let counter = 0;

/**
 * Attachments of a form: the stored ones (kept unless removed) and new ones, each uploaded at once
 * (upload address from the server, then a PUT from the browser). `onChange` gets every file the
 * form keeps (`{ name, key, type, size }`, stored ones too) and the ids of stored files taken out.
 * Saving waits for uploads: `onBusyChange` tells the form.
 */
export type FilesValue = { files: UploadedFile[]; removed: string[] };

export const filesValueOf = (initial: OpsFile[]): FilesValue => ({ files: initial.map(({ name, key, type, size }) => ({ name, key, type, size })), removed: [] });

export function FilesField({
  place,
  initial = [],
  label,
  onChange,
  onBusyChange,
  error,
}: {
  place: UploadPlace;
  initial?: OpsFile[];
  label?: string;
  onChange: (value: FilesValue) => void;
  onBusyChange?: (busy: boolean) => void;
  error?: string;
}) {
  const { t, locale, formatNumber } = useI18n();
  const toast = useToast();
  const auto = useId();
  const input = useRef<HTMLInputElement>(null);
  const rule = uploadRules[place];
  const [items, setItems] = useState<Held[]>(() => initial.map((file) => ({ ...file, state: "ready", existing: true })));
  const [removed, setRemoved] = useState<string[]>([]);
  const latest = useRef(items);
  const listeners = useRef({ onChange, onBusyChange });
  useEffect(() => {
    listeners.current = { onChange, onBusyChange };
  });
  useEffect(() => {
    latest.current = items;
    listeners.current.onBusyChange?.(items.some((item) => item.state === "uploading"));
    listeners.current.onChange({
      files: items.filter((item) => item.state === "ready" && item.key).map(({ name, key, type, size }) => ({ name, key, type, size })),
      removed,
    });
  }, [items, removed]);

  const update = (id: string, change: Partial<Held>) => setItems((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));

  const addFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (files.length === 0) return;
    const kept = latest.current.filter((item) => item.state !== "failed");
    const already = { count: kept.length, bytes: kept.reduce((sum, item) => sum + item.size, 0) };
    const problem = checkUploads(place, files, already);
    if (problem) {
      toast.error(
        problem.kind === "tooMany"
          ? t("ops.files.tooMany", { count: problem.max })
          : problem.kind === "wrongType"
            ? t("ops.files.wrongType", { name: problem.name })
            : problem.kind === "tooBig"
              ? t("ops.files.tooBig", { name: problem.name, size: problem.maxMb })
              : t("ops.files.tooBigTogether", { size: problem.maxMb }),
      );
      return;
    }
    const added = files.map((file) => {
      counter += 1;
      const type = uploadType(place, file);
      return {
        file,
        held: {
          id: `new-${counter}`,
          name: file.name,
          key: "",
          type,
          size: file.size,
          shape: type.startsWith("image/") ? "image" : type.startsWith("video/") ? "video" : type === "application/pdf" ? "pdf" : "document",
          url: null,
          state: "uploading",
          existing: false,
        } satisfies Held,
      };
    });
    setItems((current) => [...current, ...added.map((entry) => entry.held)]);
    const result = await getOpsUploadTargets({ place, already, files: files.map((file) => ({ name: file.name, type: uploadType(place, file), size: file.size })) });
    if (!result.ok) {
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      toast.error(errorText(result.error, t));
      for (const entry of added) update(entry.held.id, { state: "failed" });
      return;
    }
    await Promise.all(
      added.map(async (entry, index) => {
        const target = result.data[index];
        if (!target) return update(entry.held.id, { state: "failed" });
        try {
          const response = await fetch(target.url, { method: "PUT", body: entry.file, headers: { "Content-Type": entry.held.type } });
          update(entry.held.id, response.ok ? { state: "ready", key: target.fileKey } : { state: "failed" });
        } catch {
          update(entry.held.id, { state: "failed" });
        }
      }),
    );
  };

  const remove = (item: Held) => {
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    if (item.existing) setRemoved((current) => [...current, item.id]);
  };

  const helpId = `${auto}-help`;
  const errorId = `${auto}-error`;
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? `${helpId} ${errorId}` : helpId}>
      <legend className="mb-1 text-label font-medium text-fg">{label ?? t("ops.files.label")}</legend>
      <FieldHelp id={helpId}>{t(`ops.files.help.${place}` as const, { count: rule.maxFiles })}</FieldHelp>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-control border border-outline bg-surface p-2 ps-3">
              <span className="flex size-10 flex-none items-center justify-center rounded bg-surface-muted text-fg-muted">
                <FileIcon shape={item.shape} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <bdi className="truncate text-body font-medium text-fg">{item.name}</bdi>
                <span className={item.state === "failed" ? "text-caption text-danger" : "text-caption text-fg-muted"}>
                  {item.state === "uploading" ? t("ops.files.uploading") : item.state === "failed" ? t("ops.files.failedOne") : item.size ? sizeText(item.size, t, formatNumber) : ""}
                </span>
              </span>
              <Button variant="ghost" size="md" icon={Trash2} onClick={() => remove(item)} aria-label={t("ops.files.remove", { name: item.name })}>
                {t("ops.files.removeShort")}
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
        accept={acceptFor(place)}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => void addFiles(event.target.files)}
      />
      <div>
        <Button variant="secondary" size="md" icon={Plus} onClick={() => input.current?.click()}>
          {t("ops.files.add")}
        </Button>
      </div>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </fieldset>
  );
}
