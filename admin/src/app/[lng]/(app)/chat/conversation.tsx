"use client";

import { ArrowLeft, Paperclip, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AttachmentTray } from "@/components/comms/attachment-tray";
import { EmojiButton, insertAtCursor } from "@/components/comms/emoji-button";
import { MessageMedia, PlaceLinks } from "@/components/comms/message-media";
import { useAttachments } from "@/components/comms/use-attachments";
import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { LocalDateTime } from "@/components/team/local-date-time";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  CHAT_MESSAGE_MAX,
  DEFAULT_EDIT_WINDOW_MINUTES,
  MESSAGES_PAGE_SIZE,
  canEditMessage,
  chatReplyBlock,
  mediaPayload,
  mergeChatMessages,
  previewOf,
  readChatError,
  systemEventParts,
  toChatMessage,
  toChatMessages,
  type ChatMessage,
  type Conversation,
} from "@/lib/chat/chat";
import { cn } from "@/lib/cn";
import { acceptFor, messageTypeFor } from "@/lib/media/files";

import { Avatar, roleWord, useChatErrorText } from "./chat-bits";
import { GroupFormDialog, MembersDialog } from "./group-dialogs";
import { isolate } from "@/lib/comms/bidi";

export type ChatViewer = { id: string; userType: number };
/** What this screen asked the server to do to the whole conversation, so the answer gets the right words. */
export type OwnAction = "clear" | "deleteChat" | "leave" | "deleteGroup";

const stopWords: Record<string, MessageKey> = {
  GUARD_SITE_CHANGED: "chat.conversation.stopped.GUARD_SITE_CHANGED",
  SITE_SUPERVISOR_UNASSIGNED: "chat.conversation.stopped.SITE_SUPERVISOR_UNASSIGNED",
  USER_DEACTIVATED: "chat.conversation.stopped.USER_DEACTIVATED",
  USER_DELETED: "chat.conversation.stopped.USER_DELETED",
};

const previewWords: Record<Exclude<ReturnType<typeof previewOf>, "text">, MessageKey> = {
  deleted: "chat.preview.deleted",
  system: "chat.preview.system",
  location: "chat.preview.location",
  photo: "chat.preview.photo",
  video: "chat.preview.video",
  voice: "chat.preview.voice",
  pdf: "chat.preview.pdf",
  document: "chat.preview.document",
  files: "chat.preview.files",
};

/** The short words for a message (inbox line, reply quote). */
export function usePreviewText() {
  const { t } = useI18n();
  return (message: Pick<ChatMessage, "type" | "text" | "deleted" | "media">) => {
    const kind = previewOf(message);
    return kind === "text" ? message.text.trim() : t(previewWords[kind]);
  };
}

/** "{actor} added {targets}" for a group event, with "You" for the reader. */
export function useSystemText(viewerId: string) {
  const { t, intlLocale, locale } = useI18n();
  return (message: ChatMessage) => {
    if (!message.system) return message.text || t("chat.system.changed");
    const parts = systemEventParts(message.system, viewerId);
    const actor = parts.actor.you ? t("chat.system.you") : isolate(parts.actor.name || t("chat.unknown"), locale);
    const names = parts.targets.map((target) => (target.you ? t("chat.system.youLower") : isolate(target.name || t("chat.unknown"), locale)));
    if (parts.kind === "member_added") return t("chat.system.added", { actor, targets: new Intl.ListFormat(intlLocale).format(names) });
    if (parts.kind === "member_removed") return t("chat.system.removed", { actor, target: names[0] ?? "" });
    if (parts.kind === "member_left") return t("chat.system.left", { actor });
    return message.text || t("chat.system.changed");
  };
}

/**
 * One conversation: header with its options, the messages (older ones on request, live new ones,
 * edits and deletions), and the reply box, or one sentence saying why there is none.
 */
export function ConversationView({
  conversation,
  viewer,
  imageBase,
  onBack,
  onOwnAction,
}: {
  conversation: Conversation;
  viewer: ChatViewer;
  imageBase: string;
  onBack: () => void;
  onOwnAction: (action: OwnAction, commonId: string) => void;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const errorText = useChatErrorText();
  const previewText = usePreviewText();
  const systemText = useSystemText(viewer.id);
  const commonId = conversation.commonId;
  const isGroup = conversation.kind === "group";
  const title = (isGroup ? conversation.group?.name : conversation.peer?.name) || t("chat.unknown");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loaded, setLoaded] = useState(!commonId);
  const [failed, setFailed] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [windowMinutes, setWindowMinutes] = useState(DEFAULT_EDIT_WINDOW_MINUTES);
  const [now, setNow] = useState(() => Date.now());

  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [optionsFor, setOptionsFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [confirm, setConfirm] = useState<OwnAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [dialog, setDialog] = useState<"members" | "edit" | null>(null);

  const files = useAttachments("chat");
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const stickToEnd = useRef(true);
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (sendTimer.current && clearTimeout(sendTimer.current)), []);

  // The edit window runs out while the screen is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const box = log.current;
    if (box && stickToEnd.current) box.scrollTop = box.scrollHeight;
  }, [messages]);

  // Opened message options stay in sight, also on the last message.
  useEffect(() => {
    if (optionsFor) document.getElementById(`chat-message-${optionsFor}`)?.scrollIntoView({ block: "nearest" });
  }, [optionsFor]);

  // Pictures and videos get their height when they load: stay at the newest message.
  useEffect(() => {
    const box = log.current;
    if (!box) return;
    const keepAtEnd = () => {
      if (stickToEnd.current) box.scrollTop = box.scrollHeight;
    };
    box.addEventListener("load", keepAtEnd, true);
    box.addEventListener("loadedmetadata", keepAtEnd, true);
    return () => {
      box.removeEventListener("load", keepAtEnd, true);
      box.removeEventListener("loadedmetadata", keepAtEnd, true);
    };
  }, []);

  // Join the conversation's room, ask for the newest messages and mark them read; again after a reconnection.
  useEffect(() => {
    if (status !== "live" || !commonId) return;
    emit("joinChat", { commonId });
    emit("chatGetMessages", { commonId, page: 1, limit: MESSAGES_PAGE_SIZE });
    emit("chatRead", { commonId });
    return () => {
      emit("leaveChat", { commonId });
    };
  }, [emit, commonId, status]);

  useRealtimeEvent("chatMessages", (payload) => {
    const body = (payload ?? {}) as {
      data?: unknown;
      meta?: { page?: unknown; total?: unknown; editWindowMinutes?: unknown };
      conversation?: { commonId?: unknown };
    };
    if (String(body.conversation?.commonId ?? "") !== commonId) return;
    const page = Number(body.meta?.page) || 1;
    const list = toChatMessages(body.data);
    stickToEnd.current = page === 1;
    setMessages((current) => mergeChatMessages(current, list));
    setTotal(Number(body.meta?.total) || 0);
    setPages((current) => Math.max(current, page));
    const minutes = Number(body.meta?.editWindowMinutes);
    if (Number.isFinite(minutes) && minutes > 0) setWindowMinutes(minutes);
    setLoaded(true);
    setFailed(false);
    setLoadingOlder(false);
  });

  const finishSending = () => {
    if (sendTimer.current) clearTimeout(sendTimer.current);
    setSending(false);
  };

  useRealtimeEvent("chatMessage", (payload) => {
    const message = toChatMessage(payload);
    if (!message) return;
    const forDraft = !commonId && message.from === viewer.id && message.to === conversation.peer?.id;
    if (message.commonId !== commonId && !forDraft) return;
    const isNew = !messages.some((row) => row.id === message.id);
    stickToEnd.current = true;
    setMessages((current) => mergeChatMessages(current, [message]));
    if (isNew) setTotal((value) => value + 1);
    if (message.from === viewer.id) {
      if (sending) {
        finishSending();
        setText("");
        setReplyTo(null);
        files.clear();
      }
    } else emit("chatRead", { commonId });
  });
  useRealtimeEvent("chatMessageEdited", (payload) => {
    const message = toChatMessage(payload);
    if (!message || message.commonId !== commonId) return;
    setMessages((current) => (current.some((row) => row.id === message.id) ? mergeChatMessages(current, [message]) : current));
    if (editing?.id === message.id && sending) {
      finishSending();
      setEditing(null);
      setText("");
    }
  });
  useRealtimeEvent("chatMessageDeleted", (payload) => {
    const message = toChatMessage(payload);
    if (!message || message.commonId !== commonId) return;
    setMessages((current) => (current.some((row) => row.id === message.id) ? mergeChatMessages(current, [message]) : current));
    if (deleting?.id === message.id) {
      setDeleting(null);
      setDeleteBusy(false);
      toast.success(t("chat.actions.messageDeleted"));
    }
    if (editing?.id === message.id) {
      setEditing(null);
      setText("");
    }
  });
  useRealtimeEvent("chatCleared", (payload) => {
    if (String((payload as { commonId?: unknown } | null)?.commonId ?? "") !== commonId) return;
    setMessages([]);
    setTotal(0);
    setReplyTo(null);
    if (confirm === "clear") {
      setConfirm(null);
      setConfirmBusy(false);
      toast.success(t("chat.actions.cleared"));
    }
  });
  useRealtimeEvent("chatError", (payload) => {
    const problem = readChatError(payload);
    if (!problem) return;
    switch (problem.event) {
      case "chatGetMessages":
        if (!loaded) setFailed(true);
        setLoadingOlder(false);
        return;
      case "chatSend":
      case "chatReply":
      case "chatEdit":
        if (!sending) return;
        finishSending();
        if (problem.key === "msg_too_long" || problem.key === "message_required") {
          setError(errorText(problem));
          field.current?.focus();
        } else toast.error(errorText(problem));
        return;
      case "chatDeleteMessage":
        if (!deleteBusy) return;
        setDeleteBusy(false);
        setDeleting(null);
        toast.error(errorText(problem));
        return;
      case "chatClear":
      case "chatDeleteConversation":
      case "chatLeaveGroup":
      case "chatDeleteGroup":
        if (!confirmBusy) return;
        setConfirmBusy(false);
        setConfirm(null);
        toast.error(errorText(problem));
        return;
    }
  });

  const loadOlder = () => {
    if (!emit("chatGetMessages", { commonId, page: pages + 1, limit: MESSAGES_PAGE_SIZE })) {
      toast.error(t("chat.conversation.notConnected"));
      return;
    }
    stickToEnd.current = false;
    setLoadingOlder(true);
  };

  const block = chatReplyBlock(conversation, viewer.userType);

  const send = () => {
    if (sending) return;
    const message = text.trim();
    if (editing) {
      if (!message) {
        setError(t("chat.conversation.messageRequired"));
        field.current?.focus();
        return;
      }
    } else {
      if (files.uploading) return toast.error(t("comms.files.waitForUpload"));
      if (files.failed) return toast.error(t("comms.files.removeFailed"));
      if (!message && files.keys.length === 0) {
        setError(t("chat.conversation.messageRequired"));
        field.current?.focus();
        return;
      }
    }
    if (message.length > CHAT_MESSAGE_MAX) {
      setError(t("chat.conversation.messageTooLong", { max: CHAT_MESSAGE_MAX }));
      field.current?.focus();
      return;
    }
    let sent: boolean;
    if (editing) sent = emit("chatEdit", { messageId: editing.id, msg: message });
    else {
      const ready = files.items.filter((item) => item.state === "ready" && item.key);
      const media = mediaPayload(ready.map((item) => ({ key: item.key as string, name: item.name })));
      const messageData = {
        msg: message,
        msgType: messageTypeFor(
          ready.map((item) => item.kind),
          "chat",
        ),
        ...(media.length ? { media } : {}),
      };
      const target = isGroup ? { commonId } : { to: conversation.peer?.id, ...(commonId ? { commonId } : {}) };
      sent = replyTo
        ? emit("chatReply", { ...target, messageData, replyMsgId: replyTo.id })
        : emit("chatSend", { ...target, messageData });
    }
    if (!sent) return toast.error(t("chat.conversation.notConnected"));
    setSending(true);
    sendTimer.current = setTimeout(() => {
      setSending(false);
      toast.error(t("chat.conversation.notSent"));
    }, 15_000);
  };

  const runConfirm = () => {
    if (!confirm) return;
    const event = { clear: "chatClear", deleteChat: "chatDeleteConversation", leave: "chatLeaveGroup", deleteGroup: "chatDeleteGroup" }[confirm];
    if (!emit(event, { commonId })) return toast.error(t("chat.conversation.notConnected"));
    if (confirm !== "clear") onOwnAction(confirm, commonId);
    setConfirmBusy(true);
  };

  const confirmWords: Record<OwnAction, { title: string; message: string; confirm: string; keep: string }> = {
    clear: {
      title: t("chat.actions.clearTitle", { name: isolate(title, locale) }),
      message: t("chat.actions.clearText"),
      confirm: t("chat.actions.clearConfirm"),
      keep: t("chat.actions.clearKeep"),
    },
    deleteChat: {
      title: t("chat.actions.deleteChatTitle", { name: isolate(title, locale) }),
      message: t("chat.actions.deleteChatText", { name: isolate(title, locale) }),
      confirm: t("chat.actions.deleteChatConfirm"),
      keep: t("chat.actions.deleteChatKeep"),
    },
    leave: {
      title: t("chat.groups.leaveTitle", { name: isolate(title, locale) }),
      message: t("chat.groups.leaveText"),
      confirm: t("chat.groups.leaveConfirm"),
      keep: t("chat.groups.leaveKeep"),
    },
    deleteGroup: {
      title: t("chat.groups.deleteTitle", { name: isolate(title, locale) }),
      message: t("chat.groups.deleteText"),
      confirm: t("chat.groups.deleteConfirm"),
      keep: t("chat.groups.deleteKeep"),
    },
  };

  const showOriginal = (id: string) => {
    const target = document.getElementById(`chat-message-${id}`);
    if (!target) return toast.info(t("chat.conversation.originalGone"));
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    target.focus({ preventScroll: true });
  };

  const subtitle = isGroup
    ? t("chat.conversation.members", { count: conversation.group?.memberCount ?? 0 })
    : [conversation.peer ? t(roleWord(conversation.peer.userType)) : "", conversation.peer?.siteName ?? ""].filter(Boolean).join(" · ");

  return (
    <section aria-labelledby="chat-title" className="flex min-w-0 flex-1 flex-col gap-4 rounded-card border border-outline bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-3">
        <div className="lg:hidden">
          <Button variant="ghost" size="md" icon={ArrowLeft} flipIconInRtl onClick={onBack}>
            {t("chat.conversation.back")}
          </Button>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar
              name={title}
              photo={isGroup ? (conversation.group?.image ?? null) : (conversation.peer?.photo ?? null)}
              imageBase={imageBase}
              group={isGroup}
              size="lg"
            />
            <div className="flex min-w-0 flex-col">
              <h2 id="chat-title" className="text-heading font-semibold break-words text-fg">
                <bdi>{title}</bdi>
              </h2>
              {subtitle ? <p className="text-label text-fg-muted">{subtitle}</p> : null}
            </div>
          </div>
          {commonId ? (
            <Button
              variant="secondary"
              size="md"
              aria-expanded={showOptions}
              aria-controls="chat-options"
              onClick={() => setShowOptions((value) => !value)}
              className="w-full sm:w-auto"
            >
              {t("chat.conversation.options")}
            </Button>
          ) : null}
        </div>
        {commonId && showOptions ? (
          <div id="chat-options" className="rounded-control border border-outline bg-surface-muted p-3">
            <ButtonRow>
              {isGroup ? (
                <Button variant="secondary" size="md" onClick={() => setDialog("members")}>
                  {t("chat.groups.members")}
                </Button>
              ) : null}
              {isGroup && conversation.isGroupAdmin ? (
                <Button variant="secondary" size="md" onClick={() => setDialog("edit")}>
                  {t("chat.groups.edit")}
                </Button>
              ) : null}
              <Button variant="secondary" size="md" onClick={() => setConfirm("clear")}>
                {t("chat.actions.clear")}
              </Button>
              {isGroup ? (
                conversation.isGroupAdmin ? (
                  <Button variant="danger" size="md" onClick={() => setConfirm("deleteGroup")}>
                    {t("chat.groups.delete")}
                  </Button>
                ) : (
                  <Button variant="danger" size="md" onClick={() => setConfirm("leave")}>
                    {t("chat.groups.leave")}
                  </Button>
                )
              ) : (
                <Button variant="danger" size="md" onClick={() => setConfirm("deleteChat")}>
                  {t("chat.actions.deleteChat")}
                </Button>
              )}
            </ButtonRow>
          </div>
        ) : null}
      </div>

      {failed ? (
        <Notice
          kind="error"
          action={
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setFailed(false);
                emit("chatGetMessages", { commonId, page: 1, limit: MESSAGES_PAGE_SIZE });
              }}
            >
              {t("common.tryAgain")}
            </Button>
          }
        >
          {t("chat.conversation.loadFailed")}
        </Notice>
      ) : null}

      {loaded && messages.length < total ? (
        <div className="flex justify-center">
          <Button variant="ghost" size="md" busy={loadingOlder} onClick={loadOlder}>
            {t("chat.conversation.older")}
          </Button>
        </div>
      ) : null}

      <ol
        ref={log}
        role="log"
        aria-live="polite"
        aria-label={t("chat.conversation.messages")}
        tabIndex={0}
        onScroll={(event) => {
          const box = event.currentTarget;
          stickToEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        }}
        className="flex max-h-[60dvh] min-h-64 flex-col gap-3 overflow-y-auto rounded-control bg-surface-muted p-3 sm:p-4"
      >
        {!loaded && !failed ? (
          <li className="py-8 text-center text-body text-fg-muted">{t("chat.conversation.loading")}</li>
        ) : null}
        {loaded && messages.length === 0 ? (
          <li className="py-8 text-center text-body text-fg-muted">{t("chat.conversation.empty")}</li>
        ) : null}
        {messages.map((message) => {
          if (message.system || message.type === 7) {
            return (
              <li key={message.id} className="flex justify-center">
                <p className="rounded-full bg-surface px-4 py-1.5 text-center text-caption text-fg-muted">
                  <bdi>{systemText(message)}</bdi>
                  {message.createdAt ? (
                    <>
                      {" · "}
                      <LocalDateTime value={message.createdAt} />
                    </>
                  ) : null}
                </p>
              </li>
            );
          }
          const mine = message.from === viewer.id;
          const editable = canEditMessage(message, viewer.id, { windowMinutes, now, stopped: conversation.stopped });
          const open = optionsFor === message.id;
          return (
            <li key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                id={`chat-message-${message.id}`}
                tabIndex={-1}
                className={cn(
                  "flex max-w-[min(36rem,92%)] flex-col gap-2 rounded-card border px-4 py-3 focus-visible:outline-3",
                  mine ? "border-brand/30 bg-brand/10" : "border-outline bg-surface",
                )}
              >
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-label">
                  <bdi className="font-semibold text-fg">{mine ? t("chat.conversation.you") : message.fromName || title}</bdi>
                  <span className="text-caption text-fg-muted">
                    {message.createdAt ? <LocalDateTime value={message.createdAt} /> : null}
                    {message.editedAt && !message.deleted ? ` · ${t("chat.conversation.edited")}` : ""}
                  </span>
                </p>
                {message.reply ? (
                  <button
                    type="button"
                    onClick={() => showOriginal(message.reply?.id ?? "")}
                    className="flex min-h-control-md flex-col items-start gap-0.5 rounded-control border-s-4 border-brand bg-surface-muted px-3 py-2 text-start focus-visible:outline-3"
                    aria-label={t("chat.conversation.original")}
                  >
                    <bdi className="text-caption font-semibold text-fg">
                      {message.reply.from === viewer.id ? t("chat.conversation.you") : message.reply.fromName || t("chat.unknown")}
                    </bdi>
                    <span dir="auto" className="line-clamp-2 text-caption text-fg-muted">
                      {previewText({ type: message.reply.type, text: message.reply.text, deleted: false, media: [] }) ||
                        t("chat.preview.files")}
                    </span>
                  </button>
                ) : null}
                {message.deleted ? (
                  <p className="text-body text-fg-muted italic">{t("chat.conversation.deleted")}</p>
                ) : (
                  <>
                    {message.text && !message.location ? (
                      <p dir="auto" className="text-body whitespace-pre-wrap break-words text-fg">
                        {message.text}
                      </p>
                    ) : null}
                    {message.location ? (
                      <PlaceLinks
                        latitude={message.location.latitude}
                        longitude={message.location.longitude}
                        label={t("chat.conversation.location")}
                      />
                    ) : null}
                    <MessageMedia items={message.media} baseUrl={imageBase} tone={mine ? "mine" : "theirs"} />
                  </>
                )}
                {!message.deleted && commonId && !block ? (
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="ghost"
                      size="md"
                      aria-expanded={open}
                      onClick={() => setOptionsFor(open ? null : message.id)}
                      className="self-start"
                    >
                      {t("chat.conversation.messageOptions")}
                    </Button>
                    {open ? (
                      <ButtonRow>
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => {
                            setEditing(null);
                            setReplyTo(message);
                            setOptionsFor(null);
                            field.current?.focus();
                          }}
                        >
                          {t("chat.conversation.reply")}
                        </Button>
                        {editable ? (
                          <Button
                            variant="secondary"
                            size="md"
                            onClick={() => {
                              setReplyTo(null);
                              setEditing(message);
                              setText(message.text);
                              setError(null);
                              setOptionsFor(null);
                              field.current?.focus();
                            }}
                          >
                            {t("chat.conversation.edit")}
                          </Button>
                        ) : null}
                        {mine ? (
                          <Button
                            variant="danger"
                            size="md"
                            onClick={() => {
                              setDeleting(message);
                              setOptionsFor(null);
                            }}
                          >
                            {t("chat.conversation.delete")}
                          </Button>
                        ) : null}
                      </ButtonRow>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {block ? (
        <Notice kind="info">
          {block === "staff"
            ? t("chat.conversation.staff")
            : block === "notContact"
              ? t("chat.conversation.notContact")
              : t(stopWords[conversation.stopReason] ?? "chat.conversation.stopped.unknown")}
        </Notice>
      ) : status !== "live" ? null : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {replyTo ? (
            <div className="flex flex-col gap-2 rounded-control border-s-4 border-brand bg-surface-muted p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-label font-semibold text-fg">
                  {t("chat.conversation.replyingTo", {
                    name: replyTo.from === viewer.id ? t("chat.conversation.you") : replyTo.fromName || title,
                  })}
                </span>
                <span dir="auto" className="line-clamp-2 text-caption text-fg-muted">
                  {previewText(replyTo)}
                </span>
              </div>
              <Button variant="ghost" size="md" onClick={() => setReplyTo(null)}>
                {t("chat.conversation.cancelReply")}
              </Button>
            </div>
          ) : null}
          {editing ? (
            <div className="flex flex-col gap-2 rounded-control border-s-4 border-brand bg-surface-muted p-3 sm:flex-row sm:items-center">
              <span className="flex-1 text-label font-semibold text-fg">{t("chat.conversation.editing")}</span>
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  setEditing(null);
                  setText("");
                  setError(null);
                }}
              >
                {t("chat.conversation.cancelEdit")}
              </Button>
            </div>
          ) : null}
          <TextArea
            ref={field}
            label={t("chat.conversation.write")}
            help={t("chat.conversation.writeHelp", { count: text.length, max: CHAT_MESSAGE_MAX })}
            value={text}
            rows={2}
            maxLength={CHAT_MESSAGE_MAX + 100}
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
          {editing ? null : <AttachmentTray items={files.items} onRemove={files.remove} />}
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept={acceptFor("chat")}
            onChange={(event) => {
              void files.add(event.target.files);
              event.target.value = "";
            }}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-3">
              {editing ? null : (
                <Button variant="secondary" size="md" icon={Paperclip} onClick={() => picker.current?.click()}>
                  {t("comms.files.attach")}
                </Button>
              )}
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
              {editing ? t("chat.conversation.saveEdit") : t("chat.conversation.send")}
            </Button>
          </div>
          {editing ? null : <p className="text-caption text-fg-muted">{t("comms.files.chatLimits")}</p>}
        </form>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t("chat.actions.deleteMessageTitle")}
        message={t("chat.actions.deleteMessageText")}
        confirmLabel={t("chat.actions.deleteMessageConfirm")}
        cancelLabel={t("chat.actions.deleteMessageKeep")}
        busy={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          if (!emit("chatDeleteMessage", { messageId: deleting.id })) return toast.error(t("chat.conversation.notConnected"));
          setDeleteBusy(true);
        }}
      />
      <ConfirmDialog
        open={confirm !== null}
        title={confirm ? confirmWords[confirm].title : ""}
        message={confirm ? confirmWords[confirm].message : ""}
        confirmLabel={confirm ? confirmWords[confirm].confirm : ""}
        cancelLabel={confirm ? confirmWords[confirm].keep : ""}
        busy={confirmBusy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
      {isGroup && dialog === "members" ? (
        <MembersDialog open conversation={conversation} viewerId={viewer.id} imageBase={imageBase} onClose={() => setDialog(null)} />
      ) : null}
      {isGroup && dialog === "edit" && conversation.group ? (
        <GroupFormDialog
          open
          group={conversation.group}
          viewerId={viewer.id}
          imageBase={imageBase}
          onClose={() => setDialog(null)}
          onCreated={() => undefined}
        />
      ) : null}
    </section>
  );
}
