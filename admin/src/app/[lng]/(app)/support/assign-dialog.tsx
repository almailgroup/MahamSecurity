"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { FormDialog } from "@/components/companies/form-dialog";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Checkbox, Select, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/lib/action-result";
import { checkValues } from "@/lib/form-check";
import { assignSchema, ASSIGN_NOTES_MAX, type Ticket } from "@/lib/support/tickets";
import { goToSignIn } from "@/lib/use-server-form";
import { assignTicket, loadRoleUsers, loadSupportRoles, type RoleUser, type SupportRole } from "@/server/actions/support";
import { isolate } from "@/lib/comms/bidi";

/**
 * "Give to a sub admin team" (the old Assign modal): a role that can answer tickets, optionally
 * some of its people, and an optional note. The platform owner only, for tickets the server marks
 * `canApprove`.
 */
export function AssignDialog({ ticket, onClose }: { ticket: Ticket | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [roles, setRoles] = useState<SupportRole[] | null>(null);
  const [rolesFailed, setRolesFailed] = useState(false);
  const [roleId, setRoleId] = useState("");
  const [users, setUsers] = useState<RoleUser[] | null>(null);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();
  const [, startLoading] = useTransition();
  const roleRef = useRef<HTMLSelectElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const ticketId = ticket?.id ?? null;

  const loadRoles = () => {
    setRolesFailed(false);
    startLoading(async () => {
      const result = await loadSupportRoles();
      if (result.ok) setRoles(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setRolesFailed(true);
    });
  };

  // A new ticket: start again, with the role it already has (if it was given before).
  const [shownFor, setShownFor] = useState<string | null>(null);
  if (ticketId !== shownFor) {
    setShownFor(ticketId);
    setRoleId(ticket?.assignToRoleId ?? "");
    setUserIds(ticket?.assignToUserIds ?? []);
    setNotes("");
    setErrors({});
    setUsers(null);
  }

  // Roles are read once per page, the first time the dialog opens.
  useEffect(() => {
    if (!ticketId || roles !== null) return;
    let stale = false;
    void loadSupportRoles().then((result) => {
      if (stale) return;
      if (result.ok) setRoles(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setRolesFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [ticketId, roles, locale]);

  useEffect(() => {
    if (!ticketId || !roleId) return;
    let stale = false;
    void loadRoleUsers({ roleId }).then((result) => {
      if (stale) return;
      if (result.ok) {
        setUsers(result.data);
        setUserIds((current) => current.filter((id) => result.data.some((user) => user.id === id)));
      } else setUsers([]);
    });
    return () => {
      stale = true;
    };
  }, [ticketId, roleId]);

  const save = () => {
    if (!ticket) return;
    const checked = checkValues(assignSchema, { roleId, userIds, notes });
    if (!checked.ok) {
      const next: Record<string, string> = {};
      for (const [field, key] of Object.entries(checked.errors)) if (key) next[field] = t(key);
      setErrors(next);
      if (next.roleId) roleRef.current?.focus();
      else if (next.notes) notesRef.current?.focus();
      return;
    }
    startSaving(async () => {
      const result = await assignTicket({ ticketId: ticket.id, subject: ticket.subject, ...checked.data });
      if (result.ok) {
        if (result.message) toast.success(result.message);
        onClose();
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") {
        const fields = result.error.fields;
        setErrors({ roleId: fields.assignTo ?? "", notes: fields.assignmentNotes ?? "" });
        if (fields.assignTo || fields.assignmentNotes) return;
      }
      toast.error(errorText(result.error, t));
    });
  };

  return (
    <FormDialog open={ticket !== null} title={t("support.assign.title", { subject: isolate(ticket?.subject || t("support.thisTicket"), locale) })} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <p className="text-body text-fg">{t("support.assign.lead")}</p>
        {rolesFailed ? (
          <Notice
            kind="error"
            action={
              <Button variant="secondary" size="md" onClick={loadRoles}>
                {t("common.tryAgain")}
              </Button>
            }
          >
            {t("support.assign.rolesFailed")}
          </Notice>
        ) : roles !== null && roles.length === 0 ? (
          <Notice kind="info">{t("support.assign.noRoles")}</Notice>
        ) : (
          <Select
            ref={roleRef}
            label={t("support.assign.role")}
            help={t("support.assign.roleHelp")}
            value={roleId}
            error={errors.roleId || undefined}
            placeholder={roles === null ? t("common.loading") : t("support.assign.rolePlaceholder")}
            options={(roles ?? []).map((role) => ({ value: role.id, label: role.name }))}
            onChange={(event) => {
              setRoleId(event.target.value);
              setUserIds([]);
              setUsers(null);
              setErrors((current) => ({ ...current, roleId: "" }));
            }}
          />
        )}
        {roleId ? (
          <fieldset className="flex flex-col gap-1">
            <legend className="text-label font-semibold text-fg">{t("support.assign.people")}</legend>
            <p className="text-caption text-fg-muted">{t("support.assign.peopleHelp")}</p>
            {users === null ? (
              <p className="py-2 text-body text-fg-muted">{t("common.loading")}</p>
            ) : users.length === 0 ? (
              <p className="py-2 text-body text-fg-muted">{t("support.assign.noPeople")}</p>
            ) : (
              users.map((user) => (
                <Checkbox
                  key={user.id}
                  label={<bdi>{user.name}</bdi>}
                  help={user.email || undefined}
                  checked={userIds.includes(user.id)}
                  onChange={(event) =>
                    setUserIds((current) => (event.target.checked ? [...current, user.id] : current.filter((id) => id !== user.id)))
                  }
                />
              ))
            )}
          </fieldset>
        ) : null}
        <TextArea
          ref={notesRef}
          label={t("support.assign.notes")}
          optional
          help={t("support.assign.notesHelp", { count: ASSIGN_NOTES_MAX })}
          value={notes}
          maxLength={ASSIGN_NOTES_MAX + 50}
          error={errors.notes || undefined}
          rows={3}
          onChange={(event) => {
            setNotes(event.target.value);
            setErrors((current) => ({ ...current, notes: "" }));
          }}
        />
        <ButtonRow stack="always">
          <Button variant="primary" size="lg" busy={saving} onClick={save}>
            {t("support.assign.save")}
          </Button>
          <Button variant="secondary" size="lg" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
        </ButtonRow>
      </div>
    </FormDialog>
  );
}
