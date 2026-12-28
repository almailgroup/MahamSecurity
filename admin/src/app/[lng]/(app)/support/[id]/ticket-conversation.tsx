"use client";

import { Paperclip, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { AttachmentTray } from "@/components/comms/attachment-tray";
import { EmojiButton, insertAtCursor } from "@/components/comms/emoji-button";
import { LiveOffNote } from "@/components/comms/live-off-note";
import { MessageMedia } from "@/components/comms/message-media";
import { useAttachments } from "@/components/comms/use-attachments";
import { useRealtimeConnect, useRealtimeEmit, useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { LocalDateTime } from "@/components/team/local-date-time";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { cn } from "@/lib/cn";
import { acceptFor } from "@/lib/media/files";
import { MESSAGE_MAX, mergeMessages, toTicketMessage, type ReplyBlock, type TicketMessage } from "@/lib/support/tickets";
import { goToSignIn } from "@/lib/use-server-form";
import { loadTicketMessages, sendTicketMessage } from "@/server/actions/support";

const blockWords: Record<Exclude<ReplyBlock, null>, MessageKey> = {
  closed: "support.conversation.closed",
  assigned: "support.conversation.assigned",
  noPermission: "support.conversation.cannotReply",
};

/**
 * The ticket's messages as chat bubbles (yours on the end side), older ones on request, live new
 * ones through the ticket's socket room (joined only here, after the server showed this person the
 * ticket), and the reply box with files and emoji.
 */
export function TicketConversation({
  ticketId,
  viewerId,
  initialMessages,
  initialTotal,
  loadFailed,
  block,
  blockText,
  imageBase,
}: {
  ticketId: string;
  viewerId: string;
  initialMessages: TicketMessage[];
  initialTotal: number;
  loadFailed: boolean;
  block: ReplyBlock;
  /** The Company and Site panels' own sentence for why there is no reply box (C6). */
  blockText?: string;
  imageBase: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const emit = useRealtimeEmit();
  const [messages, setMessages] = useState(() => mergeMessages([], initialMessages));
  const [total, setTotal] = useState(initialTotal);
  const [pagesLoaded, setPagesLoaded] = useState(1);
  const [olderFailed, setOlderFailed] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingOlder, startOlder] = useTransition();
  const [sending, startSending] = useTransition();
  const [refreshing, startRefreshing] = useTransition();
  const files = useAttachments("support");
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const stickToEnd = useRef(true);

  // New props after a refresh: keep what is on screen and add what is new.
  const [seen, setSeen] = useState(initialMessages);
  if (seen !== initialMessages) {
    setSeen(initialMessages);
    setMessages((current) => mergeMessages(current, initialMessages));
    setTotal((current) => Math.max(current, initialTotal));
  }

  useEffect(() => {
    const box = log.current;
    if (box && stickToEnd.current) box.scrollTop = box.scrollHeight;
  }, [messages]);

  useRealtimeConnect(() => {
    emit("joinSupportChat", { ticketId });
  });
  useEffect(() => () => void emit("leaveSupportChat", { ticketId }), [emit, ticketId]);

  useRealtimeEvent("supportSendMessage", (payload) => {
    const raw = (payload as { ticketObj?: unknown } | null)?.ticketObj;
    if (String((raw as { ticketId?: unknown } | null)?.ticketId ?? "") !== ticketId) return;
    const message = toTicketMessage(raw);
    if (!message) return;
    // A message that arrives twice (socket and reload) counts once.
    if (messages.some((row) => row.id === message.id)) return;
    stickToEnd.current = true;
    setMessages((current) => mergeMessages(current, [message]));
    setTotal((value) => value + 1);
  });
  const onClosed = (payload: unknown) => {
    if (String((payload as { ticketId?: unknown } | null)?.ticketId ?? "") === ticketId) router.refresh();
  };
  useRealtimeEvent("closeTicket", onClosed);
  useRealtimeEvent("closeToPending", onClosed);

  const reloadNewest = async () => {
    const result = await loadTicketMessages({ ticketId, page: 1 });
    if (result.ok) {
      stickToEnd.current = true;
      setMessages((current) => mergeMessages(current, result.data.messages));
      setTotal(result.data.meta.total);
    } else if (result.error.kind === "signedOut") goToSignIn(locale);
  };

  const loadOlder = () => {
    setOlderFailed(false);
    startOlder(async () => {
      const result = await loadTicketMessages({ ticketId, page: pagesLoaded + 1 });
      if (result.ok) {
        stickToEnd.current = false;
        setMessages((current) => mergeMessages(current, result.data.messages));
        setTotal(result.data.meta.total);
        setPagesLoaded((value) => value + 1);
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setOlderFailed(true);
    });
  };

  const send = () => {
    const message = text.trim();
    if (files.uploading) {
      toast.error(t("comms.files.waitForUpload"));
      return;
    }
    if (files.failed) {
      toast.error(t("comms.files.removeFailed"));
      return;
    }
    if (!message && files.keys.length === 0) {
      setError(t("support.errors.messageRequired"));
      field.current?.focus();
      return;
    }
    if (message.length > MESSAGE_MAX) {
      setError(t("support.errors.messageTooLong"));
      field.current?.focus();
      return;
    }
    startSending(async () => {
      const result = await sendTicketMessage({ ticketId, message, files: files.keys });
      if (result.ok) {
        setText("");
        files.clear();
        await reloadNewest();
        field.current?.focus();
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") {
        setError(Object.values(result.error.fields)[0] ?? t("errors.checkFields"));
        field.current?.focus();
        return;
      }
      toast.error(errorText(result.error, t));
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="ticket-conversation" className="flex flex-col gap-4 rounded-card border border-outline bg-surface p-4 sm:p-6">
      <h2 id="ticket-conversation" className="text-heading font-semibold text-fg">
        {t("support.conversation.title")}
      </h2>
      <LiveOffNote
        refreshing={refreshing}
        onRefresh={() =>
          startRefreshing(async () => {
            await reloadNewest();
            router.refresh();
          })
        }
      />
      {loadFailed ? (
        <Notice
          kind="error"
          action={
            <Button variant="secondary" size="md" onClick={() => startRefreshing(reloadNewest)} busy={refreshing}>
              {t("common.tryAgain")}
            </Button>
          }
        >
          {t("support.conversation.loadFailed")}
        </Notice>
      ) : null}

      {messages.length < total ? (
        <div className="flex flex-col items-center gap-2">
          <Button variant="ghost" size="md" busy={loadingOlder} onClick={loadOlder}>
            {t("support.conversation.older")}
          </Button>
          {olderFailed ? <p className="text-label text-danger-fg">{t("support.conversation.olderFailed")}</p> : null}
        </div>
      ) : null}

      <ol
        ref={log}
        role="log"
        aria-live="polite"
        aria-label={t("support.conversation.messages")}
        tabIndex={0}
        onScroll={(event) => {
          const box = event.currentTarget;
          stickToEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        }}
        className="flex max-h-[65dvh] min-h-48 flex-col gap-4 overflow-y-auto rounded-control bg-surface-muted p-3 sm:p-4"
      >
        {messages.length === 0 && !loadFailed ? (
          <li className="py-8 text-center text-body text-fg-muted">{t("support.conversation.empty")}</li>
        ) : null}
        {messages.map((message) => {
          const mine = message.sender.id === viewerId;
          return (
            <li key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "flex max-w-[min(36rem,92%)] flex-col gap-2 rounded-card border px-4 py-3",
                  mine ? "border-brand/30 bg-brand/10" : "border-outline bg-surface",
                )}
              >
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-label">
                  <bdi className="font-semibold text-fg">{mine ? t("support.conversation.you") : message.sender.name || t("support.unknownPerson")}</bdi>
                  <span className="text-caption text-fg-muted">
                    <LocalDateTime value={message.createdAt} />
                  </span>
                </p>
                {message.text ? (
                  <p dir="auto" className="text-body whitespace-pre-wrap break-words text-fg">
                    {message.text}
                  </p>
                ) : null}
                <MessageMedia items={message.media.map((key) => ({ key }))} baseUrl={imageBase} tone={mine ? "mine" : "theirs"} />
              </div>
            </li>
          );
        })}
      </ol>

      {block || blockText ? (
        <Notice kind="info">{blockText ?? (block ? t(blockWords[block]) : "")}</Notice>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <TextArea
            ref={field}
            label={t("support.conversation.reply")}
            help={t("support.conversation.replyHelp", { count: text.length, max: MESSAGE_MAX })}
            value={text}
            rows={3}
            maxLength={MESSAGE_MAX + 100}
            error={error ?? undefined}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                send();
              }
            }}
          />
          <AttachmentTray items={files.items} onRemove={files.remove} />
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept={acceptFor("support")}
            onChange={(event) => {
              void files.add(event.target.files);
              event.target.value = "";
            }}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" size="md" icon={Paperclip} onClick={() => picker.current?.click()}>
                {t("comms.files.attach")}
              </Button>
              <EmojiButton
                onPick={(emoji) => {
                  const next = insertAtCursor(field.current, text, emoji);
                  setText(next.value);
                  requestAnimationFrame(() => {
                    field.current?.focus();
                    field.current?.setSelectionRange(next.cursor, next.cursor);
                  });
                }}
              />
            </div>
            <Button type="submit" variant="primary" size="lg" icon={Send} flipIconInRtl busy={sending} className="w-full sm:w-auto">
              {t("support.conversation.send")}
            </Button>
          </div>
          <p className="text-caption text-fg-muted">{t("comms.files.supportLimits")}</p>
        </form>
      )}
    </section>
  );
}
