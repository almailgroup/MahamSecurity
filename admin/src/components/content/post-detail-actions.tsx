"use client";

import { Eye, EyeOff, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/i18n/client";
import type { PostKind } from "@/lib/content/posts";
import { deletePost, togglePost } from "@/server/actions/content";

import { PostStatus } from "./post-list";

/** Status with Show/Hide, and Delete (asks first, then back to the list). */
export function PostDetailActions({
  kind,
  id,
  name,
  active,
  canStatus,
  canDelete,
  backHref,
  confirmHide = false,
}: {
  kind: PostKind;
  id: string;
  name: string;
  active: boolean;
  canStatus: boolean;
  canDelete: boolean;
  backHref: string;
  /** Ask before hiding (the Company panel's policies, C8b). */
  confirmHide?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  const [deleting, setDeleting] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [busy, setBusy] = useState<"status" | "delete" | null>(null);

  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-caption font-medium text-fg-muted">{t("content.details.status")}</span>
        <PostStatus active={active} />
      </div>
      <div className="flex flex-wrap gap-3">
        {canStatus ? (
          <Button
            variant="secondary"
            size="md"
            icon={active ? EyeOff : Eye}
            busy={action.pending && busy === "status"}
            onClick={() => {
              if (confirmHide && active) {
                setHiding(true);
                return;
              }
              setBusy("status");
              action.run(() => togglePost({ kind, id, showing: active }));
            }}
          >
            {active ? t("content.status.hide") : t("content.status.show")}
          </Button>
        ) : null}
        {canDelete ? (
          <Button variant="danger" size="md" icon={Trash2} onClick={() => setDeleting(true)}>
            {t("content.details.delete")}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={deleting}
        title={t(`content.kinds.${kind}.deleteTitle`, { name })}
        message={t(`content.kinds.${kind}.deleteMessage`)}
        confirmLabel={t(`content.kinds.${kind}.deleteConfirm`)}
        cancelLabel={t(`content.kinds.${kind}.deleteCancel`)}
        busy={action.pending && busy === "delete"}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setBusy("delete");
          action.run(
            () => deletePost({ kind, id }),
            () => {
              setDeleting(false);
              router.push(backHref);
            },
          );
        }}
      />
      {confirmHide ? (
        <ConfirmDialog
          open={hiding}
          title={t("companyPolicies.hide.title", { name })}
          message={t("companyPolicies.hide.message")}
          confirmLabel={t("companyPolicies.hide.confirm")}
          cancelLabel={t("companyPolicies.hide.cancel")}
          busy={action.pending && busy === "status"}
          onCancel={() => setHiding(false)}
          onConfirm={() => {
            setBusy("status");
            action.run(() => togglePost({ kind, id, showing: true }), () => setHiding(false));
          }}
        />
      ) : null}
    </div>
  );
}
