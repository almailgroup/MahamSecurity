"use client";

import { ImagePlus, Trash2, UserMinus, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useAttachments } from "@/components/comms/use-attachments";
import { FormDialog } from "@/components/companies/form-dialog";
import { useRealtimeEmit, useRealtimeEvent, useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  groupSchema,
  readChatError,
  toConversation,
  toGroup,
  toMembers,
  type ChatGroup,
  type Conversation,
  type GroupMember,
} from "@/lib/chat/chat";
import { acceptFor, fileUrl } from "@/lib/media/files";
import { makeGroupThumbnail } from "@/server/actions/attachments";

import { Avatar, PeoplePicker, roleWord, useChatErrorText } from "./chat-bits";
import { isolate } from "@/lib/comms/bidi";

type Errors = { name?: string; description?: string; memberIds?: string };

const fieldOfError: Record<string, keyof Errors> = {
  group_name_required: "name",
  group_name_min: "name",
  group_name_max: "name",
  group_min_members: "memberIds",
  group_member_not_eligible: "memberIds",
};

/**
 * New group (name, description, picture, people) or Edit group (name, description, picture), over
 * `chatCreateGroup` / `chatUpdateGroup`. The dialog waits for the server's answer before closing.
 */
export function GroupFormDialog({
  open,
  group,
  viewerId,
  imageBase,
  onClose,
  onCreated,
}: {
  open: boolean;
  /** The group to edit; null for a new group. */
  group: ChatGroup | null;
  viewerId: string;
  imageBase: string;
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
}) {
  const { t, locale } = useI18n();
  return (
    <FormDialog
      open={open}
      title={group ? t("chat.groups.editTitle", { name: isolate(group.name, locale) }) : t("chat.groups.createTitle")}
      onClose={onClose}
    >
      <GroupForm group={group} viewerId={viewerId} imageBase={imageBase} onClose={onClose} onCreated={onCreated} />
    </FormDialog>
  );
}

function GroupForm({
  group,
  viewerId,
  imageBase,
  onClose,
  onCreated,
}: {
  group: ChatGroup | null;
  viewerId: string;
  imageBase: string;
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const emit = useRealtimeEmit();
  const errorText = useChatErrorText();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [keptImage, setKeptImage] = useState<string | null>(group?.image ?? null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const photo = useAttachments("chatGroup");
  const picker = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const done = () => {
    if (timer.current) clearTimeout(timer.current);
    setSaving(false);
  };

  useRealtimeEvent("chatGroupCreated", (payload) => {
    if (!saving || group) return;
    const body = (payload ?? {}) as { group?: unknown; commonId?: unknown; inbox?: unknown };
    const created = toGroup(body.group);
    if (!created || created.createdBy !== viewerId || created.name !== name.trim()) return;
    done();
    const row = toConversation({ ...(body.inbox as object), commonId: String(body.commonId ?? created.commonId), conversationType: "group", group: body.group, isGroupAdmin: true });
    toast.success(t("chat.groups.created", { name: isolate(created.name, locale) }));
    if (row) onCreated(row);
    onClose();
  });
  useRealtimeEvent("chatGroupUpdated", (payload) => {
    const body = (payload ?? {}) as { commonId?: unknown; saved?: unknown };
    if (!saving || !group || body.saved !== true || String(body.commonId) !== group.commonId) return;
    done();
    toast.success(t("chat.groups.saved"));
    onClose();
  });
  useRealtimeEvent("chatError", (payload) => {
    const error = readChatError(payload);
    if (!saving || !error || (error.event !== "chatCreateGroup" && error.event !== "chatUpdateGroup")) return;
    done();
    const field = error.key ? fieldOfError[error.key] : undefined;
    if (field) {
      setErrors({ [field]: errorText(error) });
      if (field === "name") nameRef.current?.focus();
    } else toast.error(errorText(error));
  });

  const newPhoto = photo.items[0] ?? null;
  const shownPhoto = newPhoto?.preview ?? (keptImage ? fileUrl(imageBase, keptImage) : null);

  const save = async () => {
    if (saving) return;
    const parsed = groupSchema(!group).safeParse({ name, description, memberIds });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0]) as keyof Errors;
        next[field] ??= t(issue.message as MessageKey);
      }
      setErrors(next);
      if (next.name) nameRef.current?.focus();
      else if (next.description) descriptionRef.current?.focus();
      return;
    }
    if (photo.uploading) return toast.error(t("comms.files.waitForUpload"));
    if (photo.failed) return toast.error(t("chat.groups.photoFailed"));
    setErrors({});
    setSaving(true);
    const image = photo.keys[0] ?? keptImage;
    if (photo.keys[0]) await makeGroupThumbnail({ key: photo.keys[0] }).catch(() => null);
    const sent = group
      ? emit("chatUpdateGroup", { commonId: group.commonId, name: parsed.data.name, description: parsed.data.description, image })
      : emit("chatCreateGroup", { name: parsed.data.name, description: parsed.data.description, image, memberIds: parsed.data.memberIds });
    if (!sent) {
      setSaving(false);
      return toast.error(t("chat.conversation.notConnected"));
    }
    timer.current = setTimeout(() => {
      setSaving(false);
      toast.error(t("chat.errors.generic"));
    }, 15_000);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField
        ref={nameRef}
        label={t("chat.groups.name")}
        help={t("chat.groups.nameHelp")}
        value={name}
        maxLength={GROUP_NAME_MAX + 20}
        error={errors.name}
        onChange={(event) => {
          setName(event.target.value);
          setErrors((current) => ({ ...current, name: undefined }));
        }}
      />
      <TextArea
        ref={descriptionRef}
        label={t("chat.groups.description")}
        optional
        help={t("chat.groups.descriptionHelp")}
        value={description}
        rows={3}
        maxLength={GROUP_DESCRIPTION_MAX + 50}
        error={errors.description}
        onChange={(event) => {
          setDescription(event.target.value);
          setErrors((current) => ({ ...current, description: undefined }));
        }}
      />
      <div className="flex flex-col gap-3">
        <span className="text-label font-semibold text-fg">{t("chat.groups.photo")}</span>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {shownPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview or the stored picture
            <img src={shownPhoto} alt="" className="size-20 flex-none rounded-full border border-outline object-cover" />
          ) : (
            <Avatar name={name} photo={null} imageBase={imageBase} group size="lg" />
          )}
          <ButtonRow>
            <Button variant="secondary" size="md" icon={ImagePlus} onClick={() => picker.current?.click()}>
              {shownPhoto ? t("chat.groups.changePhoto") : t("chat.groups.addPhoto")}
            </Button>
            {shownPhoto ? (
              <Button
                variant="ghost"
                size="md"
                icon={Trash2}
                onClick={() => {
                  photo.clear();
                  setKeptImage(null);
                }}
              >
                {t("chat.groups.removePhoto")}
              </Button>
            ) : null}
          </ButtonRow>
        </div>
        <p className="text-caption text-fg-muted">
          {photo.uploading ? t("chat.groups.photoUploading") : photo.failed ? t("chat.groups.photoFailed") : t("chat.groups.photoHelp")}
        </p>
        <input
          ref={picker}
          type="file"
          hidden
          accept={acceptFor("chatGroup")}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            photo.clear();
            void photo.add([file]);
          }}
        />
      </div>
      {group ? null : (
        <PeoplePicker
          legend={t("chat.groups.people")}
          help={t("chat.groups.peopleHelp")}
          picked={memberIds}
          error={errors.memberIds}
          onChange={(ids) => {
            setMemberIds(ids);
            setErrors((current) => ({ ...current, memberIds: undefined }));
          }}
        />
      )}
      <ButtonRow stack="always">
        <Button type="submit" variant="primary" size="lg" busy={saving}>
          {group ? t("chat.groups.save") : t("chat.groups.create")}
        </Button>
        <Button variant="secondary" size="lg" onClick={onClose} disabled={saving}>
          {t("common.cancel")}
        </Button>
      </ButtonRow>
    </form>
  );
}

/**
 * Members of a group: everyone with their role; the group's creator can remove people and add
 * more (`chatGetGroupMembers`, `chatRemoveGroupMember`, `chatAddGroupMembers`).
 */
export function MembersDialog({
  open,
  conversation,
  viewerId,
  imageBase,
  onClose,
}: {
  open: boolean;
  conversation: Conversation;
  viewerId: string;
  imageBase: string;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  return (
    <FormDialog
      open={open}
      title={t("chat.groups.membersTitle", { name: isolate(conversation.group?.name || t("chat.inbox.group"), locale) })}
      onClose={onClose}
    >
      <MemberList conversation={conversation} viewerId={viewerId} imageBase={imageBase} />
    </FormDialog>
  );
}

function MemberList({ conversation, viewerId, imageBase }: { conversation: Conversation; viewerId: string; imageBase: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const emit = useRealtimeEmit();
  const status = useRealtimeStatus();
  const errorText = useChatErrorText();
  const commonId = conversation.commonId;
  const [members, setMembers] = useState<GroupMember[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(conversation.isGroupAdmin);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<GroupMember | null>(null);
  const [busy, setBusy] = useState<"remove" | "add" | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [pickError, setPickError] = useState<string | undefined>();

  useEffect(() => {
    if (status === "live") emit("chatGetGroupMembers", { commonId });
  }, [emit, commonId, status]);

  useRealtimeEvent("chatGroupMembers", (payload) => {
    const body = (payload ?? {}) as { commonId?: unknown; members?: unknown; isGroupAdmin?: unknown };
    if (String(body.commonId) !== commonId) return;
    setFailed(false);
    setMembers(toMembers(body.members));
    setIsAdmin(body.isGroupAdmin === true);
  });
  useRealtimeEvent("chatGroupMembersUpdated", (payload) => {
    const body = (payload ?? {}) as { commonId?: unknown; addedMemberIds?: unknown; removedMemberId?: unknown };
    if (String(body.commonId) !== commonId) return;
    emit("chatGetGroupMembers", { commonId });
    if (busy === "remove" && removing && String(body.removedMemberId) === removing.id) {
      toast.success(t("chat.groups.removed", { name: isolate(removing.name, locale) }));
      setRemoving(null);
      setBusy(null);
    }
    if (busy === "add" && Array.isArray(body.addedMemberIds)) {
      toast.success(t("chat.groups.added"));
      setBusy(null);
      setAdding(false);
      setPicked([]);
    }
  });
  useRealtimeEvent("chatError", (payload) => {
    const error = readChatError(payload);
    if (!error) return;
    if (error.event === "chatGetGroupMembers") setFailed(true);
    if ((error.event === "chatRemoveGroupMember" && busy === "remove") || (error.event === "chatAddGroupMembers" && busy === "add")) {
      setBusy(null);
      toast.error(errorText(error));
    }
  });

  if (failed) {
    return (
      <Notice
        kind="error"
        action={
          <Button variant="secondary" size="md" onClick={() => emit("chatGetGroupMembers", { commonId })}>
            {t("common.tryAgain")}
          </Button>
        }
      >
        {t("chat.groups.membersFailed")}
      </Notice>
    );
  }
  if (members === null) return <p className="text-body text-fg-muted">{t("common.loading")}</p>;

  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-col divide-y divide-outline rounded-control border border-outline">
        {members.map((member) => {
          const you = member.id === viewerId;
          return (
            <li key={member.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={member.name} photo={member.photo} imageBase={imageBase} />
                <div className="flex min-w-0 flex-col">
                  <bdi className="text-body font-semibold break-words text-fg">
                    {you ? t("chat.conversation.you") : member.name || t("chat.unknown")}
                  </bdi>
                  <span className="text-caption text-fg-muted">
                    {[t(roleWord(member.userType)), member.isCreator ? t("chat.groups.creator") : ""].filter(Boolean).join(" · ")}
                  </span>
                </div>
              </div>
              {isAdmin && !member.isCreator && !you ? (
                <Button variant="secondary" size="md" icon={UserMinus} onClick={() => setRemoving(member)} className="w-full sm:w-auto">
                  {t("chat.groups.remove")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      {isAdmin ? (
        adding ? (
          <div className="flex flex-col gap-4 rounded-control border border-outline p-3">
            <PeoplePicker
              legend={t("chat.groups.addPeople")}
              picked={picked}
              excluded={members.map((member) => member.id)}
              error={pickError}
              onChange={(ids) => {
                setPicked(ids);
                setPickError(undefined);
              }}
            />
            <ButtonRow stack="always">
              <Button
                variant="primary"
                size="lg"
                busy={busy === "add"}
                onClick={() => {
                  if (picked.length === 0) return setPickError(t("chat.groups.addNone"));
                  if (!emit("chatAddGroupMembers", { commonId, memberIds: picked })) return toast.error(t("chat.conversation.notConnected"));
                  setBusy("add");
                }}
              >
                {t("chat.groups.addPicked")}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                disabled={busy === "add"}
                onClick={() => {
                  setAdding(false);
                  setPicked([]);
                }}
              >
                {t("common.cancel")}
              </Button>
            </ButtonRow>
          </div>
        ) : (
          <Button variant="secondary" size="md" icon={UserPlus} onClick={() => setAdding(true)}>
            {t("chat.groups.addPeople")}
          </Button>
        )
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        title={t("chat.groups.removeTitle", { name: isolate(removing?.name || t("chat.unknown"), locale) })}
        message={t("chat.groups.removeText", { name: isolate(removing?.name || t("chat.unknown"), locale), group: isolate(conversation.group?.name ?? "", locale) })}
        confirmLabel={t("chat.groups.removeConfirm")}
        cancelLabel={t("chat.groups.removeKeep")}
        busy={busy === "remove"}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          if (!emit("chatRemoveGroupMember", { commonId, memberId: removing.id })) return toast.error(t("chat.conversation.notConnected"));
          setBusy("remove");
        }}
      />
    </div>
  );
}
