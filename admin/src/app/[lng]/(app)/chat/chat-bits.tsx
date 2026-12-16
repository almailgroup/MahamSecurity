"use client";

import { Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { Checkbox, SearchField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { CONTACTS_PAGE_SIZE, readChatError, toPeople, type ChatErrorKey, type ChatPerson } from "@/lib/chat/chat";
import { cn } from "@/lib/cn";
import { fileUrl } from "@/lib/media/files";

const roleWords: Record<number, MessageKey> = {
  1: "chat.roles.owner",
  2: "chat.roles.subAdmin",
  3: "chat.roles.company",
  4: "chat.roles.staff",
  5: "chat.roles.guard",
  6: "chat.roles.site",
  8: "chat.roles.supervisor",
};

export const roleWord = (userType: number): MessageKey => roleWords[userType] ?? "chat.roles.person";

/** The words for a `chatError`: ours for known keys, else the server's sentence, else a general one. */
export function useChatErrorText() {
  const { t } = useI18n();
  return (error: { key: ChatErrorKey | null; message: string }) =>
    error.key ? t(`chat.errors.${error.key}`) : error.message || t("chat.errors.generic");
}

/** A search box value, trimmed and settled for 400 ms. */
export function useSettled(value: string, delay = 400) {
  const [settled, setSettled] = useState(value.trim());
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value.trim()), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** A picture, or the person's initials, or a group mark. Decorative: the name is always next to it. */
export function Avatar({
  name,
  photo,
  imageBase,
  group = false,
  size = "md",
}: {
  name: string;
  photo: string | null;
  imageBase: string;
  group?: boolean;
  size?: "md" | "lg";
}) {
  const url = photo ? fileUrl(imageBase, photo) : null;
  const box = size === "lg" ? "size-12" : "size-11";
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- pictures live on the backend's storage
      <img src={url} alt="" className={cn(box, "flex-none rounded-full border border-outline object-cover")} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(box, "inline-flex flex-none items-center justify-center rounded-full bg-brand/15 text-label font-semibold text-fg")}
    >
      {group ? <Users className="size-5" strokeWidth={2.25} /> : initials(name) || "?"}
    </span>
  );
}

/**
 * A searchable list of people with a checkbox each (group members to add), over the socket's
 * `chatGroupEligibleContacts`. People in `excluded` (already in the group) are left out.
 */
export function PeoplePicker({
  picked,
  onChange,
  excluded = [],
  legend,
  help,
  error,
}: {
  picked: readonly string[];
  onChange: (ids: string[]) => void;
  excluded?: readonly string[];
  legend: string;
  help?: string;
  error?: string;
}) {
  const { t, intlLocale } = useI18n();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const [search, setSearch] = useState("");
  const query = useSettled(search);
  const [people, setPeople] = useState<ChatPerson[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const asked = useRef("");
  /** Names of picked people, kept when a search hides them. */
  const [known, setKnown] = useState<Record<string, string>>({});

  useEffect(() => {
    if (status !== "live") return;
    asked.current = query;
    emit("chatGroupEligibleContacts", { search: query, page: 1, limit: CONTACTS_PAGE_SIZE });
  }, [emit, query, status]);

  useRealtimeEvent("chatGroupEligibleContacts", (payload) => {
    const body = (payload ?? {}) as { data?: unknown; meta?: { page?: unknown; total?: unknown }; search?: unknown };
    if (String(body.search ?? "") !== asked.current) return;
    const list = toPeople(body.data);
    const at = Number(body.meta?.page) || 1;
    setFailed(false);
    setTotal(Number(body.meta?.total) || 0);
    setPage(at);
    setPeople((current) => (at === 1 || !current ? list : [...current, ...list.filter((person) => !current.some((row) => row.id === person.id))]));
    setKnown((current) => ({ ...current, ...Object.fromEntries(list.map((person) => [person.id, person.name])) }));
  });
  useRealtimeEvent("chatError", (payload) => {
    if (readChatError(payload)?.event === "chatGroupEligibleContacts") setFailed(true);
  });

  const shown = (people ?? []).filter((person) => !excluded.includes(person.id));
  const loadedAll = (people?.length ?? 0) >= total;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-label font-semibold text-fg">{legend}</legend>
      {help ? <p className="text-caption text-fg-muted">{help}</p> : null}
      <SearchField label={t("chat.groups.searchPeople")} value={search} onValueChange={setSearch} autoComplete="off" />
      {picked.length > 0 ? (
        <p className="text-label text-fg" aria-live="polite">
          {t("chat.groups.picked", { count: picked.length })}
          {": "}
          <bdi>{new Intl.ListFormat(intlLocale, { type: "unit" }).format(picked.map((id) => known[id] || "…"))}</bdi>
        </p>
      ) : null}
      {error ? (
        <p className="text-label font-semibold text-danger-fg" role="alert">
          {error}
        </p>
      ) : null}
      {failed ? (
        <Notice kind="error">{t("chat.groups.peopleFailed")}</Notice>
      ) : people === null ? (
        <p className="text-body text-fg-muted">{t("chat.contacts.loading")}</p>
      ) : shown.length === 0 ? (
        <p className="text-body text-fg-muted">{excluded.length && !query ? t("chat.groups.everyoneIn") : t("chat.groups.noPeople")}</p>
      ) : (
        <div className="flex max-h-72 flex-col overflow-y-auto rounded-control border border-outline px-3">
          {shown.map((person) => (
            <Checkbox
              key={person.id}
              label={<bdi>{person.name || t("chat.unknown")}</bdi>}
              help={[t(roleWord(person.userType)), person.email].filter(Boolean).join(" · ")}
              checked={picked.includes(person.id)}
              onChange={(event) =>
                onChange(event.target.checked ? [...picked, person.id] : picked.filter((id) => id !== person.id))
              }
            />
          ))}
        </div>
      )}
      {people !== null && !loadedAll ? (
        <Button
          variant="secondary"
          size="md"
          onClick={() => emit("chatGroupEligibleContacts", { search: query, page: page + 1, limit: CONTACTS_PAGE_SIZE })}
        >
          {t("chat.groups.morePeople")}
        </Button>
      ) : null}
    </fieldset>
  );
}
