"use client";

import { Check, Pencil, Plus, Power, Tags, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { FormDialog } from "@/components/companies/form-dialog";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ListState, PageMeta, StatusFilter } from "@/lib/companies/list";
import { employeeTypeSchema, TYPE_TITLE_MAX, type EmployeeTypeRow } from "@/lib/people/employee-types";
import { useServerForm } from "@/lib/use-server-form";
import { deleteEmployeeType, saveEmployeeType, setEmployeeTypeActive } from "@/server/actions/people-types";

import { OnOffBadge } from "./parts";

function TypeForm({ row, onDone, onCancel }: { row: EmployeeTypeRow | null; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(employeeTypeSchema(row ? "edit" : "add"));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveEmployeeType({ id: row?.id, title: values.title }),
        (result) => {
          if (result.message) toast.success(result.message);
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextField
        name="title"
        label={t("companyPeople.types.title")}
        help={row ? t("companyPeople.types.titleEditHelp") : t("companyPeople.types.titleHelp")}
        error={form.fieldError("title")}
        defaultValue={row?.title}
        maxLength={TYPE_TITLE_MAX + 10}
        autoComplete="off"
        autoFocus
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" size="lg" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" size="lg" icon={Check} busy={form.pending}>
          {row ? t("companyPeople.form.saveChanges") : t("companyPeople.types.add")}
        </Button>
      </div>
    </form>
  );
}

/**
 * Employee types (inventory §4.6): one page with the list; Add and Edit open a small form. Turning
 * a type off or deleting it is in the Edit window.
 */
export function EmployeeTypes({
  rows,
  meta,
  filters,
  totalPages,
  can,
  loadError,
}: {
  rows: EmployeeTypeRow[];
  meta: PageMeta;
  filters: ListState;
  totalPages: number;
  can: { add: boolean; edit: boolean; delete: boolean };
  /** The list could not be read (shown instead of the list). */
  loadError: ReactNode;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useTeamAction();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const [editing, setEditing] = useState<EmployeeTypeRow | "new" | null>(null);
  const [asking, setAsking] = useState<{ kind: "off" | "delete"; row: EmployeeTypeRow } | null>(null);
  const filtered = Boolean(filters.search || filters.status);
  const clear = () => list.go({ search: "", status: "" });
  const row = editing && editing !== "new" ? editing : null;

  const done = () => {
    setEditing(null);
    setAsking(null);
    router.refresh();
  };
  const toggle = (target: EmployeeTypeRow, active: boolean) =>
    action.run("toggle", () => setEmployeeTypeActive({ id: target.id, search: target.title, active }), done);

  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.employeeTypes")}
        description={t("companyPeople.types.intro")}
        note={loadError ? undefined : t("companyPeople.types.count", { count: meta.total })}
        action={
          can.add ? (
            <Button size="lg" icon={Plus} onClick={() => setEditing("new")}>
              {t("companyPeople.types.add")}
            </Button>
          ) : null
        }
      />
      {loadError ?? (
        <div className="flex flex-col gap-6">
          <FilterBar
            label={t("companyPeople.filters.label")}
            active={filtered}
            onClear={clear}
            summary={list.pending ? t("common.loading") : t("companyPeople.types.results", { count: meta.total })}
          >
            <DebouncedSearch label={t("companyPeople.filters.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
            <Select
              label={t("companyPeople.filters.status")}
              value={list.shown.status}
              onChange={(event) => list.go({ status: event.target.value as StatusFilter })}
              options={[
                { value: "", label: t("companyPeople.filters.all") },
                { value: "active", label: t("companyPeople.filters.on") },
                { value: "off", label: t("companyPeople.filters.off") },
              ]}
            />
            <PageSizeSelect label={t("companyPeople.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
          </FilterBar>
          {rows.length === 0 ? (
            <EmptyState
              icon={Tags}
              action={
                filtered ? (
                  <Button variant="secondary" size="lg" onClick={clear}>
                    {t("common.clearFilters")}
                  </Button>
                ) : can.add ? (
                  <Button size="lg" icon={Plus} onClick={() => setEditing("new")}>
                    {t("companyPeople.types.add")}
                  </Button>
                ) : null
              }
            >
              {filtered ? t("companyPeople.types.filtered") : t("companyPeople.types.empty")}
            </EmptyState>
          ) : (
            <DataList
              rows={rows}
              rowKey={(entry) => entry.id}
              caption={t("companyPeople.pages.employeeTypes")}
              actions={
                can.edit || can.delete
                  ? [
                      {
                        label: t("companyPeople.edit"),
                        icon: Pencil,
                        accessibleLabel: (entry) => t("companyPeople.types.editLabel", { name: entry.title }),
                        onClick: (entry) => setEditing(entry),
                      },
                    ]
                  : []
              }
              columns={[
                { key: "title", header: t("companyPeople.types.title"), primary: true, cell: (entry) => <span className="break-words">{entry.title}</span> },
                { key: "status", header: t("companyPeople.filters.status"), cell: (entry) => <OnOffBadge active={entry.active} /> },
              ]}
            />
          )}
          <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
        </div>
      )}

      <FormDialog
        open={editing !== null && asking === null}
        title={row ? t("companyPeople.types.editTitle", { name: row.title }) : t("companyPeople.types.addTitle")}
        onClose={() => setEditing(null)}
      >
        {editing === "new" || (row && can.edit) ? <TypeForm row={row} onDone={done} onCancel={() => setEditing(null)} /> : null}
        {row && (can.edit || can.delete) ? (
          <div className="flex flex-col gap-3 border-t border-outline pt-5">
            <p className="text-body text-fg-muted">{row.active ? t("companyPeople.types.onHelp") : t("companyPeople.types.offHelp")}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              {can.edit ? (
                row.active ? (
                  <Button variant="secondary" size="lg" icon={Power} onClick={() => setAsking({ kind: "off", row })}>
                    {t("companyPeople.turnOff")}
                  </Button>
                ) : (
                  <Button variant="secondary" size="lg" icon={Power} busy={action.busy === "toggle"} onClick={() => toggle(row, true)}>
                    {t("companyPeople.turnOn")}
                  </Button>
                )
              ) : null}
              {can.delete ? (
                <Button variant="danger" size="lg" icon={Trash2} onClick={() => setAsking({ kind: "delete", row })}>
                  {t("companyPeople.types.delete")}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </FormDialog>

      <ConfirmDialog
        open={asking?.kind === "off"}
        title={t("companyPeople.confirmOff.title", { name: asking?.row.title ?? "" })}
        message={t("companyPeople.types.offMessage")}
        confirmLabel={t("companyPeople.turnOff")}
        cancelLabel={t("companyPeople.confirmOff.keep")}
        busy={action.busy === "toggle"}
        onCancel={() => setAsking(null)}
        onConfirm={() => asking && toggle(asking.row, false)}
      />
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title={t("companyPeople.confirmDelete.title", { name: asking?.row.title ?? "" })}
        message={t("companyPeople.types.deleteMessage")}
        confirmLabel={t("companyPeople.types.delete")}
        cancelLabel={t("companyPeople.confirmDelete.keep")}
        busy={action.busy === "delete"}
        onCancel={() => setAsking(null)}
        onConfirm={() => asking && action.run("delete", () => deleteEmployeeType({ id: asking.row.id }), done)}
      />
    </div>
  );
}
