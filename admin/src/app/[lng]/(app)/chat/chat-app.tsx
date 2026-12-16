"use client";

import { MessageCirclePlus, RefreshCw, Users } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { SearchField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { CountBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import {
  INBOX_PAGE_SIZE,
  filterConversations,
  inboxFilters,
  readChatError,
  readConversationParam,
  toChatMessage,
  toConversations,
  toGroup,
  type ChatPerson,
  type Conversation,
  type InboxFilter,
} from "@/lib/chat/chat";
import { cn } from "@/lib/cn";

import { Avatar, roleWord, useSettled } from "./chat-bits";
import { ContactsDialog } from "./contacts-dialog";
import { ConversationView, usePreviewText, useSystemText, type ChatViewer, type OwnAction } from "./conversation";
import { GroupFormDialog } from "./group-dialogs";
import { isolate } from "@/lib/comms/bidi";

const draftOf = (person: ChatPerson): Conversation => ({
  commonId: "",
  kind: "direct",
  unread: 0,
  stopped: false,
  stopReason: "",
  peer: person,
  group: null,
  last: null,
  isGroupAdmin: false,
  updatedAt: "",
});

/**
 * The inbox: conversations on one side (search, All / Unread / Groups, unread counts), the open
 * conversation on the other; on a phone one at a time. The open conversation is `?c=` in the
 * address, so Back closes it and a link can open it.
 */
export function ChatApp({ viewer, imageBase }: { viewer: ChatViewer; imageBase: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const pathname = usePathname();
  const params = useSearchParams();
  const openId = readConversationParam(params.get("c"));
  const previewText = usePreviewText();
  const systemText = useSystemText(viewer.id);

  const [rows, setRows] = useState<Conversation[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const query = useSettled(search);
  const [filter, setFilter] = useState<InboxFilter>("all");
  /** A conversation opened before the inbox lists it (a first message, a new group). */
  const [extra, setExtra] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState<ChatPerson | null>(null);
  const [dialog, setDialog] = useState<"contacts" | "group" | null>(null);
  const asked = useRef({ search: "", limit: INBOX_PAGE_SIZE });
  const ownAction = useRef<{ action: OwnAction; commonId: string } | null>(null);
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (reloadTimer.current && clearTimeout(reloadTimer.current)), []);

  const askInbox = (page: number, limit = INBOX_PAGE_SIZE) => {
    asked.current = { search: query, limit };
    return emit("chatGetInbox", { search: query, page, limit });
  };

  // First load, a new search, and again after every reconnection.
  useEffect(() => {
    if (status !== "live") return;
    asked.current = { search: query, limit: INBOX_PAGE_SIZE };
    emit("chatGetInbox", { search: query, page: 1, limit: INBOX_PAGE_SIZE });
  }, [emit, query, status]);

  /** Asks again for everything loaded so far, once things settle. */
  const reload = () => {
    if (reloadTimer.current) clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(() => askInbox(1, Math.min(100, pages * INBOX_PAGE_SIZE)), 300);
  };

  useRealtimeEvent("chatInbox", (payload) => {
    const body = (payload ?? {}) as { data?: unknown; meta?: { page?: unknown; limit?: unknown; total?: unknown }; search?: unknown };
    const limit = Number(body.meta?.limit) || 0;
    // Other parts of the page (the menu badge) ask with their own sizes; only our answers count here.
    if (String(body.search ?? "") !== asked.current.search || limit !== asked.current.limit) return;
    const page = Number(body.meta?.page) || 1;
    const list = toConversations(body.data);
    setFailed(false);
    setTotal(Number(body.meta?.total) || 0);
    if (page === 1) {
      setRows(list);
      setPages(Math.max(1, Math.round(limit / INBOX_PAGE_SIZE)));
    } else {
      setRows((current) => [...(current ?? []).filter((row) => !list.some((item) => item.commonId === row.commonId)), ...list]);
      setPages(page);
    }
    if (extra && list.some((row) => row.commonId === extra.commonId)) setExtra(null);
  });
  useRealtimeEvent("chatError", (payload) => {
    if (readChatError(payload)?.event === "chatGetInbox") setFailed(true);
  });
  useRealtimeEvent("chatInboxUpdated", reload);
  useRealtimeEvent("chatGroupCreated", reload);
  useRealtimeEvent("chatGroupUpdated", reload);
  useRealtimeEvent("chatGroupMembersUpdated", reload);
  useRealtimeEvent("chatConversationStopped", reload);
  useRealtimeEvent("chatConversationResumed", reload);
  useRealtimeEvent("chatReadDone", (payload) => {
    const commonId = String((payload as { commonId?: unknown } | null)?.commonId ?? "");
    setRows((current) => current?.map((row) => (row.commonId === commonId ? { ...row, unread: 0 } : row)) ?? current);
  });
  useRealtimeEvent("chatMessage", (payload) => {
    const message = toChatMessage(payload);
    if (!message) return;
    // The first message to someone new: the conversation now exists, so open it by its id.
    if (draft && message.from === viewer.id && message.to === draft.id) {
      setExtra({ ...draftOf(draft), commonId: message.commonId, last: message });
      setDraft(null);
      go(message.commonId, true);
    }
    reload();
  });

  const closeGone = (commonId: string, words: string) => {
    setRows((current) => current?.filter((row) => row.commonId !== commonId) ?? current);
    if (extra?.commonId === commonId) setExtra(null);
    if (openId === commonId) go("", true);
    toast.info(words);
  };
  const groupName = (commonId: string, fallback: unknown) =>
    rows?.find((row) => row.commonId === commonId)?.group?.name || toGroup(fallback)?.name || t("chat.inbox.group");
  const mine = (action: OwnAction, commonId: string) => {
    const own = ownAction.current;
    if (own?.action === action && own.commonId === commonId) {
      ownAction.current = null;
      return true;
    }
    return false;
  };
  useRealtimeEvent("chatConversationDeleted", (payload) => {
    const commonId = String((payload as { commonId?: unknown } | null)?.commonId ?? "");
    if (commonId) closeGone(commonId, mine("deleteChat", commonId) ? t("chat.actions.chatDeleted") : t("chat.errors.conversation_not_found"));
  });
  useRealtimeEvent("chatGroupRemoved", (payload) => {
    const body = (payload ?? {}) as { commonId?: unknown; group?: unknown };
    const commonId = String(body.commonId ?? "");
    if (!commonId) return;
    closeGone(commonId, mine("leave", commonId) ? t("chat.groups.left") : t("chat.groups.removedYou", { name: isolate(groupName(commonId, body.group), locale) }));
  });
  useRealtimeEvent("chatGroupDeleted", (payload) => {
    const commonId = String((payload as { commonId?: unknown } | null)?.commonId ?? "");
    if (!commonId) return;
    closeGone(commonId, mine("deleteGroup", commonId) ? t("chat.groups.deleted") : t("chat.groups.gone", { name: isolate(groupName(commonId, null), locale) }));
  });

  /** Opens a conversation (or none) by changing `?c=`; `replace` keeps Back from returning to it. */
  function go(commonId: string, replace = false) {
    const next = new URLSearchParams(params.toString());
    if (commonId) next.set("c", commonId);
    else next.delete("c");
    const query = next.toString();
    const url = `${pathname}${query ? `?${query}` : ""}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }

  const openConversation: Conversation | null = draft
    ? draftOf(draft)
    : openId
      ? (rows?.find((row) => row.commonId === openId) ?? (extra?.commonId === openId ? extra : null))
      : null;
  const missing = Boolean(openId && !draft && rows !== null && !openConversation);
  const showingConversation = Boolean(openConversation || missing);
  const shown = filterConversations(rows ?? [], filter);

  const pickContact = (person: ChatPerson) => {
    setDialog(null);
    const existing = rows?.find((row) => row.kind === "direct" && row.peer?.id === person.id);
    if (existing) {
      setDraft(null);
      go(existing.commonId);
    } else {
      setDraft(person);
      go("", true);
    }
  };

  if (status === "off" || status === "down") {
    return (
      <Notice
        kind="info"
        action={
          <Button variant="secondary" size="md" icon={RefreshCw} onClick={() => window.location.reload()}>
            {t("chat.refresh")}
          </Button>
        }
      >
        {t("chat.offline")}
      </Notice>
    );
  }

  const emptyWords = query
    ? t("chat.inbox.emptySearch", { search: isolate(query, locale) })
    : filter === "unread"
      ? t("chat.inbox.emptyUnread")
      : filter === "groups"
        ? t("chat.inbox.emptyGroups")
        : t("chat.inbox.empty");

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <section
        aria-labelledby="chat-inbox-title"
        className={cn(
          "flex w-full flex-col gap-4 rounded-card border border-outline bg-surface p-4 sm:p-5 lg:w-[24rem] lg:flex-none",
          showingConversation && "hidden lg:flex",
        )}
      >
        <h2 id="chat-inbox-title" className="sr-only">
          {t("chat.inbox.title")}
        </h2>
        <ButtonRow stack="always">
          <Button variant="primary" size="lg" icon={MessageCirclePlus} onClick={() => setDialog("contacts")}>
            {t("chat.inbox.newChat")}
          </Button>
          <Button variant="secondary" size="md" icon={Users} onClick={() => setDialog("group")}>
            {t("chat.inbox.newGroup")}
          </Button>
        </ButtonRow>
        <SearchField
          label={t("chat.inbox.search")}
          help={t("chat.inbox.searchHelp")}
          value={search}
          onValueChange={setSearch}
          autoComplete="off"
        />
        <SegmentedChoice
          name="chat-filter"
          legend={t("chat.inbox.show")}
          value={filter}
          onValueChange={(value) => setFilter(value as InboxFilter)}
          options={inboxFilters.map((value) => ({ value, label: t(`chat.inbox.filters.${value}`) }))}
        />
        {failed ? (
          <Notice
            kind="error"
            action={
              <Button variant="secondary" size="md" onClick={() => askInbox(1)}>
                {t("common.tryAgain")}
              </Button>
            }
          >
            {t("chat.inbox.loadFailed")}
          </Notice>
        ) : rows === null ? (
          <p className="py-4 text-body text-fg-muted">{status === "live" ? t("chat.inbox.loading") : t("chat.connecting")}</p>
        ) : shown.length === 0 ? (
          <p className="py-4 text-body text-fg-muted">{emptyWords}</p>
        ) : (
          <ul className="-mx-2 flex flex-col gap-1 p-0.5 lg:max-h-[60dvh] lg:overflow-y-auto" aria-label={t("chat.inbox.title")}>
            {shown.map((row) => {
              const name = (row.kind === "group" ? row.group?.name : row.peer?.name) || t("chat.unknown");
              const unread = row.commonId === openId ? 0 : row.unread;
              const last = row.last;
              const lastText = last ? (last.system ? systemText(last) : previewText(last)) : t("chat.inbox.noMessages");
              const lastMine = Boolean(last && !last.system && last.from === viewer.id);
              const selected = row.commonId === openId;
              return (
                <li key={row.commonId}>
                  <a
                    href={`${pathname}?c=${encodeURIComponent(row.commonId)}`}
                    aria-current={selected ? "true" : undefined}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                      event.preventDefault();
                      setDraft(null);
                      go(row.commonId);
                    }}
                    className={cn(
                      "flex min-h-control-lg items-center gap-3 rounded-control px-2 py-2 text-start hover:bg-surface-muted focus-visible:outline-3",
                      selected && "bg-brand/10",
                    )}
                  >
                    <Avatar
                      name={name}
                      photo={row.kind === "group" ? (row.group?.image ?? null) : (row.peer?.photo ?? null)}
                      imageBase={imageBase}
                      group={row.kind === "group"}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-baseline gap-2">
                        <bdi className={cn("min-w-0 flex-1 truncate text-body text-fg", unread > 0 ? "font-bold" : "font-semibold")}>{name}</bdi>
                        <CountBadge count={unread} />
                      </span>
                      <span className="truncate text-caption text-fg-muted">
                        {row.kind === "group" ? t("chat.inbox.group") : row.peer ? t(roleWord(row.peer.userType)) : ""}
                        {row.stopped ? ` · ${t("chat.inbox.stopped")}` : ""}
                      </span>
                      {/* The message keeps its own direction; "You:" stays on the page's side. */}
                      <span className={cn("flex min-w-0 gap-1 text-label", unread > 0 ? "font-semibold text-fg" : "text-fg-muted")}>
                        {lastMine ? <span className="flex-none">{t("chat.inbox.you")}</span> : null}
                        <bdi dir="auto" className="min-w-0 truncate">
                          {lastText}
                        </bdi>
                      </span>
                      {unread > 0 ? <span className="sr-only">{t("chat.inbox.unread", { count: unread })}</span> : null}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {rows !== null && rows.length < total ? (
          <Button variant="secondary" size="md" onClick={() => askInbox(pages + 1)}>
            {t("chat.inbox.more")}
          </Button>
        ) : null}
      </section>

      <div className={cn("min-w-0 flex-1", showingConversation ? "flex" : "hidden lg:flex")}>
        {openConversation ? (
          <ConversationView
            key={openConversation.commonId || `draft-${openConversation.peer?.id}`}
            conversation={openConversation}
            viewer={viewer}
            imageBase={imageBase}
            onBack={() => {
              if (draft) setDraft(null);
              else go("");
            }}
            onOwnAction={(action, commonId) => {
              ownAction.current = { action, commonId };
            }}
          />
        ) : missing ? (
          <div className="flex w-full flex-col gap-4 rounded-card border border-outline bg-surface p-4 sm:p-5">
            <Notice kind="info">{t("chat.errors.conversation_not_found")}</Notice>
            <Button variant="secondary" size="md" onClick={() => go("")} className="self-start">
              {t("chat.conversation.back")}
            </Button>
          </div>
        ) : (
          <div className="flex min-h-64 w-full items-center justify-center rounded-card border border-dashed border-outline bg-surface p-6">
            <p className="text-center text-body text-fg-muted">{t("chat.conversation.pick")}</p>
          </div>
        )}
      </div>

      <ContactsDialog open={dialog === "contacts"} imageBase={imageBase} onClose={() => setDialog(null)} onPick={pickContact} />
      {dialog === "group" ? (
        <GroupFormDialog
          open
          group={null}
          viewerId={viewer.id}
          imageBase={imageBase}
          onClose={() => setDialog(null)}
          onCreated={(conversation) => {
            setExtra(conversation);
            setDraft(null);
            go(conversation.commonId);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}
