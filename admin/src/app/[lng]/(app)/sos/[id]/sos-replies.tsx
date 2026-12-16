"use client";

import { Send } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { LocalDateTime } from "@/components/team/local-date-time";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { checkValues } from "@/lib/form-check";
import { readSosEvent, replySchema, REPLY_MAX, sortResponses, type SosResponse } from "@/lib/sos/alerts";
import { goToSignIn } from "@/lib/use-server-form";
import { replyToSos } from "@/server/actions/sos";

/** Replies, newest first, with a reply box (Enter sends; Shift + Enter adds a line). Live: replies from others. */
export function SosReplies({ sosId, initial, canReply }: { sosId: string; initial: SosResponse[]; canReply: boolean }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [replies, setReplies] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);

  if (seen !== initial) {
    setSeen(initial);
    setReplies(initial);
  }

  useRealtimeEvent("sosAlert", (payload) => {
    const event = readSosEvent(payload);
    if (event?.type !== "reply" || event.sosId !== sosId) return;
    setReplies((current) =>
      current.some((entry) => entry.message === event.response.message && entry.userId === event.response.userId && Math.abs(Date.parse(entry.createdAt) - Date.parse(event.response.createdAt)) < 5_000)
        ? current
        : sortResponses([event.response, ...current]),
    );
  });

  const send = () => {
    const checked = checkValues(replySchema, { message: text });
    if (!checked.ok) {
      setError(t(checked.errors.message as MessageKey));
      field.current?.focus();
      return;
    }
    startSending(async () => {
      const result = await replyToSos({ sosId, message: checked.data.message });
      if (result.ok) {
        setText("");
        if (result.message) toast.success(result.message);
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") {
        setError(Object.values(result.error.fields)[0] ?? t("errors.checkFields"));
        field.current?.focus();
        return;
      }
      toast.error(errorText(result.error, t));
    });
  };

  return (
    <Section title={t("sos.reply.title", { count: replies.length })}>
      <div className="flex flex-col gap-5">
        {canReply ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <TextArea
              ref={field}
              label={t("sos.reply.label")}
              help={t("sos.reply.help", { min: 2, max: REPLY_MAX })}
              value={text}
              rows={2}
              maxLength={REPLY_MAX + 50}
              error={error ?? undefined}
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <div>
              <Button type="submit" variant="primary" size="lg" icon={Send} flipIconInRtl busy={sending} className="w-full sm:w-auto">
                {t("sos.reply.send")}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-body text-fg-muted">{t("sos.reply.own")}</p>
        )}
        {replies.length === 0 ? (
          <p className="text-body text-fg-muted">{t("sos.reply.none")}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {replies.map((reply) => (
              <li key={reply.id} className="flex flex-col gap-1 rounded-control border border-outline bg-surface-muted p-4">
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <bdi className="text-label font-semibold text-fg">{reply.name || t("sos.unknownPerson")}</bdi>
                  <span className="text-caption text-fg-muted">
                    <LocalDateTime value={reply.createdAt} />
                  </span>
                </p>
                <p dir="auto" className="text-body whitespace-pre-wrap break-words text-fg">
                  {reply.message}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Section>
  );
}
