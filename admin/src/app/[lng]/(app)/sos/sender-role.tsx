"use client";

import { useI18n } from "@/i18n/client";
import type { senderRoleKey } from "@/lib/sos/alerts";

/** "Guard · Armed guard", "Site management", or the company role's name. */
export function SenderRole({ kind, guardType, roleName }: { kind: ReturnType<typeof senderRoleKey>; guardType: string; roleName: string }) {
  const { t } = useI18n();
  const words = t(`sos.roles.${kind}`);
  const extra = kind === "guard" ? guardType : kind === "staff" ? roleName : "";
  return (
    <span className="text-caption text-fg-muted">
      {words}
      {extra ? (
        <>
          {" · "}
          <bdi>{extra}</bdi>
        </>
      ) : null}
    </span>
  );
}
