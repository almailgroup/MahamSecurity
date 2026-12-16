"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { FormDialog } from "@/components/companies/form-dialog";
import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { CONTACTS_PAGE_SIZE, readChatError, toPeople, type ChatPerson } from "@/lib/chat/chat";

import { Avatar, roleWord, useSettled } from "./chat-bits";

/** New chat: the people this account may write to (`chatGetContacts`), searchable, a Message button each. */
export function ContactsDialog({
  open,
  imageBase,
  onClose,
  onPick,
}: {
  open: boolean;
  imageBase: string;
  onClose: () => void;
  onPick: (person: ChatPerson) => void;
}) {
  const { t } = useI18n();
  return (
    <FormDialog open={open} title={t("chat.contacts.title")} onClose={onClose}>
      <ContactList imageBase={imageBase} onPick={onPick} />
    </FormDialog>
  );
}

function ContactList({ imageBase, onPick }: { imageBase: string; onPick: (person: ChatPerson) => void }) {
  const { t } = useI18n();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const [search, setSearch] = useState("");
  const query = useSettled(search);
  const [people, setPeople] = useState<ChatPerson[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const asked = useRef("");

  useEffect(() => {
    if (status !== "live") return;
    asked.current = query;
    emit("chatGetContacts", { search: query, page: 1, limit: CONTACTS_PAGE_SIZE });
  }, [emit, query, status]);

  useRealtimeEvent("chatContacts", (payload) => {
    const body = (payload ?? {}) as { data?: unknown; meta?: { page?: unknown; total?: unknown }; search?: unknown };
    if (String(body.search ?? "") !== asked.current) return;
    const list = toPeople(body.data);
    const at = Number(body.meta?.page) || 1;
    setFailed(false);
    setTotal(Number(body.meta?.total) || 0);
    setPage(at);
    setPeople((current) => (at === 1 || !current ? list : [...current, ...list.filter((person) => !current.some((row) => row.id === person.id))]));
  });
  useRealtimeEvent("chatError", (payload) => {
    if (readChatError(payload)?.event === "chatGetContacts") setFailed(true);
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-fg">{t("chat.contacts.lead")}</p>
      <SearchField
        label={t("chat.contacts.search")}
        help={t("chat.contacts.searchHelp")}
        value={search}
        onValueChange={setSearch}
        autoComplete="off"
        autoFocus
      />
      {failed ? (
        <Notice
          kind="error"
          action={
            <Button variant="secondary" size="md" onClick={() => emit("chatGetContacts", { search: query, page: 1, limit: CONTACTS_PAGE_SIZE })}>
              {t("common.tryAgain")}
            </Button>
          }
        >
          {t("chat.contacts.loadFailed")}
        </Notice>
      ) : people === null ? (
        <p className="text-body text-fg-muted">{status === "live" ? t("chat.contacts.loading") : t("chat.offline")}</p>
      ) : people.length === 0 ? (
        <p className="text-body text-fg-muted">{t("chat.contacts.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline rounded-control border border-outline" aria-label={t("chat.contacts.title")}>
          {people.map((person) => (
            <li key={person.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={person.name} photo={person.photo} imageBase={imageBase} />
                <div className="flex min-w-0 flex-col">
                  <bdi className="text-body font-semibold break-words text-fg">{person.name || t("chat.unknown")}</bdi>
                  <span className="text-caption break-words text-fg-muted">
                    {[t(roleWord(person.userType)), person.email].filter(Boolean).join(" · ")}
                  </span>
                </div>
              </div>
              <Button
                variant="secondary"
                size="md"
                icon={MessageCircle}
                aria-label={t("chat.contacts.messageName", { name: person.name || t("chat.unknown") })}
                onClick={() => onPick(person)}
                className="w-full sm:w-auto"
              >
                {t("chat.contacts.message")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {people !== null && people.length < total ? (
        <Button variant="secondary" size="md" onClick={() => emit("chatGetContacts", { search: query, page: page + 1, limit: CONTACTS_PAGE_SIZE })}>
          {t("chat.contacts.more")}
        </Button>
      ) : null}
    </div>
  );
}
