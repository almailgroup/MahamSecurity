"use client";

import { FileText, Film, LoaderCircle, Music, X } from "lucide-react";

import { IconButton } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import type { PendingFile } from "./use-attachments";

const icons = { video: Film, audio: Music, pdf: FileText, document: FileText, image: FileText } as const;

/** The files picked for the next message, each with its state and a Remove button. */
export function AttachmentTray({ items, onRemove }: { items: PendingFile[]; onRemove: (id: string) => void }) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <ul aria-label={t("comms.files.picked")} className="flex flex-wrap gap-3">
      {items.map((item) => {
        const Icon = icons[item.kind];
        return (
          <li
            key={item.id}
            className={cn(
              "flex max-w-full items-center gap-3 rounded-control border bg-surface p-2 ps-3",
              item.state === "failed" ? "border-danger" : "border-outline",
            )}
          >
            {item.preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file
              <img src={item.preview} alt="" className="size-12 flex-none rounded-control object-cover" />
            ) : (
              <Icon aria-hidden="true" className="size-6 flex-none text-fg" />
            )}
            <span className="flex min-w-0 flex-col">
              <span dir="auto" className="max-w-56 truncate text-label font-medium text-fg">
                {item.name}
              </span>
              <span className={cn("text-caption", item.state === "failed" ? "text-danger-fg" : "text-fg-muted")}>
                {item.state === "uploading" ? (
                  <span className="inline-flex items-center gap-2">
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    {t("comms.files.uploading")}
                  </span>
                ) : item.state === "failed" ? (
                  t("comms.files.failed")
                ) : (
                  t("comms.files.ready")
                )}
              </span>
            </span>
            <IconButton icon={X} label={t("comms.files.remove", { name: item.name })} onClick={() => onRemove(item.id)} />
          </li>
        );
      })}
    </ul>
  );
}
