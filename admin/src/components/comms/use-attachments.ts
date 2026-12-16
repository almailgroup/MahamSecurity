"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/lib/action-result";
import { checkFiles, contentTypeOf, kindOf, type AttachmentPlace, type FileKind } from "@/lib/media/files";
import { goToSignIn } from "@/lib/use-server-form";
import { getUploadTargets } from "@/server/actions/attachments";

export type PendingFile = {
  id: string;
  name: string;
  kind: FileKind;
  size: number;
  /** A local preview for images. */
  preview: string | null;
  /** The stored key once uploaded. */
  key: string | null;
  state: "uploading" | "ready" | "failed";
};

let counter = 0;

/**
 * Files picked for a message or note: checked against the place's limits, then uploaded at once
 * (upload address from the server, then a PUT from the browser), like the old screens.
 */
export function useAttachments(place: AttachmentPlace) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [items, setItems] = useState<PendingFile[]>([]);
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });
  useEffect(
    () => () => {
      for (const item of latest.current) if (item.preview) URL.revokeObjectURL(item.preview);
    },
    [],
  );

  const update = (id: string, change: Partial<PendingFile>) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));

  const add = useCallback(
    async (list: FileList | File[] | null) => {
      const files = Array.from(list ?? []);
      if (files.length === 0) return;
      const problem = checkFiles(place, files, latest.current.length);
      if (problem) {
        toast.error(
          problem.kind === "tooMany"
            ? t("comms.files.tooMany", { count: problem.max })
            : problem.kind === "wrongType"
              ? t("comms.files.wrongType", { name: problem.name })
              : t("comms.files.tooBig", { name: problem.name, size: problem.maxMb }),
        );
        return;
      }
      const added = files.map((file): PendingFile & { file: File } => {
        counter += 1;
        const kind = kindOf(file) ?? "document";
        return {
          id: `file-${counter}`,
          name: file.name,
          kind,
          size: file.size,
          preview: kind === "image" ? URL.createObjectURL(file) : null,
          key: null,
          state: "uploading",
          file,
        };
      });
      const shown = added.map(({ id, name, kind, size, preview }): PendingFile => ({ id, name, kind, size, preview, key: null, state: "uploading" }));
      setItems((current) => [...current, ...shown]);
      const result = await getUploadTargets({
        place,
        files: files.map((file) => ({ name: file.name, type: contentTypeOf(file), size: file.size })),
      });
      if (!result.ok) {
        if (result.error.kind === "signedOut") {
          goToSignIn(locale);
          return;
        }
        toast.error(errorText(result.error, t));
        for (const item of added) update(item.id, { state: "failed" });
        return;
      }
      await Promise.all(
        added.map(async (item, index) => {
          const target = result.data[index];
          if (!target) return update(item.id, { state: "failed" });
          try {
            const response = await fetch(target.url, {
              method: "PUT",
              body: item.file,
              headers: { "Content-Type": contentTypeOf(item.file) },
            });
            update(item.id, response.ok ? { state: "ready", key: target.fileKey } : { state: "failed" });
          } catch {
            update(item.id, { state: "failed" });
          }
        }),
      );
    },
    [locale, place, t, toast],
  );

  const remove = useCallback((id: string) => {
    setItems((current) => {
      const gone = current.find((item) => item.id === id);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return current.filter((item) => item.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    setItems((current) => {
      for (const item of current) if (item.preview) URL.revokeObjectURL(item.preview);
      return [];
    });
  }, []);

  return {
    items,
    add,
    remove,
    clear,
    keys: items.filter((item) => item.state === "ready" && item.key).map((item) => item.key as string),
    kinds: items.filter((item) => item.state === "ready").map((item) => item.kind),
    uploading: items.some((item) => item.state === "uploading"),
    failed: items.some((item) => item.state === "failed"),
  };
}
