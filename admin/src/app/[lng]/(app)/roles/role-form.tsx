"use client";

import { Check, CheckCheck, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { TeamLink } from "@/components/team/team-link";
import { Button } from "@/components/ui/button";
import { Checkbox, FieldError, SearchField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { allPermissionIds, filterGroups, ROLE_NAME_MAX, roleFormSchema, type PermissionGroup } from "@/lib/team/roles";
import type { ActionResult } from "@/lib/action-result";
import { useServerForm } from "@/lib/use-server-form";
import { addRole, updateRole } from "@/server/actions/roles";

/**
 * Add or edit a role: its name and its permissions, grouped by area with plain names, a search
 * box, "Select all in this group", and a bar that stays at the bottom with the count and Save.
 */
export function RoleForm({
  role,
  groups,
  backHref,
  addAction = addRole,
  updateAction = updateRole,
}: {
  /** Absent when adding. `permissionIds` are the ones the catalogue shows. */
  role?: { id: string; name: string; permissionIds: string[] };
  groups: PermissionGroup[];
  backHref: string;
  /** Server Actions that save the role (the Company panel passes its own; Admin's by default). */
  addAction?: (input: unknown) => Promise<ActionResult>;
  updateAction?: (input: unknown) => Promise<ActionResult>;
}) {
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(roleFormSchema);
  const adding = !role;
  const allIds = useMemo(() => allPermissionIds(groups), [groups]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(role?.permissionIds.filter((id) => allIds.includes(id))));
  const [query, setQuery] = useState("");
  const hidden = useRef<HTMLInputElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const errorId = useId();
  const shown = useMemo(() => filterGroups(groups, query.trim()), [groups, query]);
  // While a search is typed, "select all" and "clear all" act on the permissions shown only.
  const filtering = query.trim() !== "";
  const targetIds = useMemo(() => (filtering ? allPermissionIds(shown) : allIds), [filtering, shown, allIds]);
  const permissionsError = form.fieldError("permissionIds");

  /** Writes the new choice into the hidden field at once, so the form's own check reads it. */
  const choose = (next: Set<string>, recheck: boolean) => {
    if (hidden.current) hidden.current.value = [...next].join(",");
    setSelected(next);
    const element = formElement.current;
    if (recheck && element && hidden.current) {
      form.handleChange({ currentTarget: element, target: hidden.current } as unknown as FormEvent<HTMLFormElement>);
    }
  };
  const setMany = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    choose(next, true);
  };

  const onSubmit = form.submit(
    (values) => (adding ? addAction(values) : updateAction({ ...values, roleId: role.id })),
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  return (
    <form ref={formElement} noValidate onSubmit={onSubmit} onChange={form.handleChange} className="flex flex-col gap-6">
      <div className="max-w-2xl rounded-card border border-outline bg-surface p-5 sm:p-6">
        <TextField
          name="roleName"
          label={t("roles.form.name")}
          help={t("roles.form.nameHelp")}
          error={form.fieldError("roleName")}
          defaultValue={role?.name}
          maxLength={ROLE_NAME_MAX + 20}
          autoComplete="off"
          autoFocus={adding}
        />
      </div>

      <fieldset
        name="permissionIds"
        tabIndex={-1}
        aria-describedby={permissionsError ? errorId : undefined}
        aria-invalid={permissionsError ? true : undefined}
        className={cn(
          "flex flex-col gap-5 rounded-card border bg-surface p-5 outline-none sm:p-6",
          permissionsError ? "border-danger-fg" : "border-outline",
        )}
      >
        <legend className="sr-only">{t("roles.form.permissions")}</legend>
        <input ref={hidden} type="hidden" name="permissionIds" value={[...selected].join(",")} />
        <div className="flex flex-col gap-1">
          <h2 aria-hidden="true" className="text-heading font-semibold text-fg">
            {t("roles.form.permissions")}
          </h2>
          <p className="text-body text-fg-muted">{t("roles.form.permissionsHelp")}</p>
        </div>
        <FieldError id={errorId}>{permissionsError}</FieldError>

        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <SearchField
            className="md:max-w-md"
            label={t("roles.form.search")}
            placeholder={t("roles.form.searchPlaceholder")}
            value={query}
            onValueChange={setQuery}
            onKeyDown={(event) => {
              // Enter in the search box must not send the form.
              if (event.key === "Enter") event.preventDefault();
            }}
            autoComplete="off"
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="lg" icon={CheckCheck} onClick={() => setMany(targetIds, true)}>
              {filtering ? t("roles.form.selectShown") : t("roles.form.selectAll")}
            </Button>
            <Button variant="ghost" size="lg" icon={X} onClick={() => setMany(targetIds, false)}>
              {filtering ? t("roles.form.clearShown") : t("roles.form.clearAll")}
            </Button>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-control bg-surface-muted px-4 py-3 text-body text-fg">{t("roles.form.noMatch", { query: query.trim() })}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {shown.map((group) => {
              const full = groups.find((entry) => entry.module === group.module) ?? group;
              const ids = full.items.map((item) => item.id);
              const count = ids.filter((id) => selected.has(id)).length;
              const everyone = count === ids.length;
              const title = group.module || t("roles.summary.otherGroup");
              return (
                <section
                  key={group.module || "other"}
                  aria-label={title}
                  className="flex flex-col gap-2 rounded-control border border-outline p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <h3 className="text-body font-semibold text-fg">{title}</h3>
                      <p className="text-caption text-fg-muted">
                        {t("roles.form.groupCount", { selected: formatNumber(count), total: formatNumber(ids.length) })}
                      </p>
                    </div>
                    <Button
                      variant={everyone ? "ghost" : "secondary"}
                      size="md"
                      icon={everyone ? X : Plus}
                      aria-label={`${everyone ? t("roles.form.clearGroup") : t("roles.form.selectGroup")}: ${title}`}
                      onClick={() => setMany(ids, !everyone)}
                    >
                      {everyone ? t("roles.form.clearGroup") : t("roles.form.selectGroup")}
                    </Button>
                  </div>
                  <div className="flex flex-col">
                    {group.items.map((item) => (
                      <Checkbox
                        key={item.id}
                        label={item.name}
                        checked={selected.has(item.id)}
                        onChange={(event) => {
                          const next = new Set(selected);
                          if (event.target.checked) next.add(item.id);
                          else next.delete(item.id);
                          choose(next, false);
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </fieldset>

      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />

      {/* Always reachable: the count and Save stay at the bottom of the screen. */}
      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t border-outline bg-surface/95 px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-card sm:border">
        <p aria-live="polite" className="text-body font-semibold text-fg">
          {t("roles.form.selected", { selected: formatNumber(selected.size), total: formatNumber(allIds.length) })}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <TeamLink href={backHref} variant="secondary">
            {t("roles.form.cancel")}
          </TeamLink>
          <Button type="submit" size="lg" icon={Check} busy={form.pending}>
            {adding ? t("roles.form.save") : t("roles.form.saveChanges")}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Shown instead of the editor when the catalogue could not be read: nothing could be saved. */
export function CatalogueProblem() {
  const { t } = useI18n();
  return <Notice kind="error">{t("roles.form.catalogueFailed")}</Notice>;
}
