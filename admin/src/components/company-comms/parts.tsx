"use client";

import { FileQuestion } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useI18n } from "@/i18n/client";
import type { Holder } from "@/lib/company-comms/tickets";

import { holderText } from "./support";

/** Who has a ticket now, in one plain sentence. */
export function HolderText({ holder }: { holder: Holder }) {
  const { t } = useI18n();
  return <span className="break-words">{holderText(holder, t)}</span>;
}

/** The page shown for an item that is not there (deleted, or not yours). */
export function MissingItem({ title, action, text }: { title: string; action: ReactNode; text: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} action={action} />
      <EmptyState icon={FileQuestion}>{text}</EmptyState>
    </div>
  );
}

/** Reads the page again when a socket event arrives (a new SOS, news changed …). */
export function RefreshOnEvent({ event }: { event: string }) {
  const router = useRouter();
  useRealtimeEvent(event, () => router.refresh());
  return null;
}
