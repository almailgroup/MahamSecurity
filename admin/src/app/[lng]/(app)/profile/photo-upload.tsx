"use client";

import { Camera } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/account/avatar";
import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";
import { getPhotoUploadUrl, savePhoto } from "@/server/actions/profile";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * The profile photo. A new one goes: the server asks the backend for a 60-second upload address →
 * the browser sends the file straight to storage → the server saves it (and makes a thumbnail).
 */
export function PhotoUpload({
  name,
  photo,
  thumb,
  canEdit,
}: {
  name: string;
  photo: string | null;
  thumb: string | null;
  canEdit: boolean;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, start] = useTransition();

  const fail = (error: ActionError) => {
    if (error.kind === "signedOut") goToSignIn(locale);
    else setProblem(error);
  };

  const upload = (file: File) => {
    setProblem(null);
    if (!TYPES.includes(file.type)) return setProblem({ kind: "message", message: t("account.photo.wrongType") });
    if (file.size > MAX_BYTES) return setProblem({ kind: "message", message: t("account.photo.tooBig") });
    start(async () => {
      const address = await getPhotoUploadUrl({ fileName: file.name, fileType: file.type, fileSize: file.size });
      if (!address.ok) return fail(address.error);
      const sent = await fetch(address.data.url, { method: "PUT", body: file, headers: { "Content-Type": file.type } })
        .then((response) => response.ok)
        .catch(() => false);
      if (!sent) return setProblem({ kind: "message", message: t("account.photo.uploadFailed") });
      const saved = await savePhoto({ fileKey: address.data.fileKey });
      if (!saved.ok) return fail(saved.error);
      toast.success(saved.message ?? t("account.photo.saved"));
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar key={photo ?? "none"} name={name} photo={photo} thumb={thumb} size="lg" />
        <div className="flex flex-col gap-2">
          <p className="text-label font-medium text-fg-muted">{t("account.photo.label")}</p>
          {!photo ? <p className="text-body text-fg">{t("account.photo.none")}</p> : null}
          {canEdit ? (
            <>
              <input
                ref={input}
                type="file"
                accept={TYPES.join(",")}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) upload(file);
                }}
              />
              <Button
                variant="secondary"
                size="md"
                icon={Camera}
                busy={pending}
                onClick={() => input.current?.click()}
                className="w-full sm:w-auto"
              >
                {photo ? t("account.photo.change") : t("account.photo.add")}
              </Button>
              <p className="text-caption text-fg-muted">{t("account.photo.help")}</p>
            </>
          ) : null}
        </div>
      </div>
      <FormProblem problem={problem} />
    </div>
  );
}
