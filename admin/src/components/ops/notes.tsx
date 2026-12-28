"use client";

import { NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { DialogButtons } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import type { PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { canWriteHere, noteSchema, TEXT_MAX, TITLE_MAX, writersFor, type Note, type NoteFilters, type Writer } from "@/lib/ops/notes";
import { formatDayTime } from "@/lib/time/format";
import { useServerForm } from "@/lib/use-server-form";
import { deleteNote, saveNote } from "@/server/actions/ops-notes";

import { FileLinks, FilesField, filesValueOf, type FilesValue } from "./parts";

const writerKey = (writer: Writer, panel: PanelName) => `ops.notes.writer.${panel === "site" && writer === "site" ? "me" : writer}` as MessageKey;

export function NotesView({
  rows,
  total,
  totalPages,
  filters,
  panel,
  zone,
  meId,
  site,
}: {
  rows: Note[];
  total: number;
  totalPages: number;
  filters: NoteFilters;
  panel: PanelName;
  zone: string;
  meId: string;
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const action = useAreaAction();
  const fallback: Writer = panel === "company" ? "company" : "site";
  const list = useListUrl({ writer: filters.writer === fallback ? "" : filters.writer, search: filters.search, limit: filters.limit, page: filters.page });
  const [open, setOpen] = useState<Note | null>(null);
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [removing, setRemoving] = useState<Note | null>(null);
  const writable = canWriteHere(filters, panel);
  const mine = (row: Note) => row.writer?.id === meId;
  const filtered = Boolean(filters.search);
  const actions: [RowAction<Note>] = [{ label: t("ops.common.open"), accessibleLabel: (row) => t("ops.notes.openLabel", { name: row.title }), onClick: (row) => setOpen(row) }];
  const add = (
    <Button icon={Plus} onClick={() => setEditing("new")}>
      {t("ops.notes.add")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.notes")} description={site ? t("ops.notes.siteIntro", { site }) : t("ops.notes.intro")} action={add} />
      <FilterBar label={t("ops.filters.label")} active={filtered || filters.writer !== fallback} onClear={() => list.go({ writer: "", search: "" })} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <Select
          label={t("ops.notes.writtenBy")}
          value={list.shown.writer || fallback}
          onChange={(event) => list.go({ writer: event.target.value === fallback ? "" : (event.target.value as Writer) })}
          options={writersFor(panel).map((value) => ({ value, label: t(writerKey(value, panel)) }))}
        />
        <DebouncedSearch label={t("ops.notes.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => list.go({ search: "" })}>
                {t("common.clearFilters")}
              </Button>
            ) : writable ? (
              add
            ) : null
          }
        >
          {filtered ? t("ops.notes.filtered") : t("ops.notes.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.notes")}
          actions={actions}
          columns={[
            {
              key: "title",
              header: t("ops.notes.title"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.title}</bdi>
                  <span className="line-clamp-2 text-caption text-fg-muted">{row.description}</span>
                </span>
              ),
            },
            { key: "writer", header: t("ops.notes.writtenBy"), cell: (row) => <bdi>{row.writer?.name || t("ops.common.notSet")}</bdi> },
            ...(panel === "company" && filters.writer !== "company" ? [{ key: "site", header: t("ops.common.site"), cell: (row: Note) => <bdi>{row.site || t("ops.common.notSet")}</bdi> }] : []),
            { key: "created", header: t("ops.notes.written"), nowrap: true, cell: (row) => formatDayTime(row.createdAt, intlLocale, zone) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {open ? (
        <FormDialog open title={open.title} onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-5">
            <p className="text-caption text-fg-muted">{t("ops.notes.byWhen", { name: open.writer?.name ?? "", when: formatDayTime(open.createdAt, intlLocale, zone) })}</p>
            <p className="whitespace-pre-line break-words text-body text-fg">{open.description}</p>
            <FileLinks files={open.files} />
            <ButtonRow>
              {mine(open) ? (
                <>
                  <Button
                    variant="danger"
                    icon={Trash2}
                    onClick={() => {
                      setRemoving(open);
                      setOpen(null);
                    }}
                  >
                    {t("ops.notes.delete")}
                  </Button>
                  <Button
                    icon={Pencil}
                    onClick={() => {
                      setEditing(open);
                      setOpen(null);
                    }}
                  >
                    {t("ops.notes.edit")}
                  </Button>
                </>
              ) : (
                <Button variant="secondary" onClick={() => setOpen(null)}>
                  {t("ops.common.close")}
                </Button>
              )}
            </ButtonRow>
          </div>
        </FormDialog>
      ) : null}
      {editing ? (
        <FormDialog open title={editing === "new" ? t("ops.notes.add") : t("ops.notes.editTitle", { name: editing.title })} onClose={() => setEditing(null)}>
          <NoteForm note={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        open={Boolean(removing)}
        title={t("ops.notes.deleteTitle", { name: removing?.title ?? "" })}
        message={t("ops.notes.deleteMessage")}
        confirmLabel={t("ops.notes.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && action.run(() => deleteNote({ id: removing.id, title: removing.title }), () => setRemoving(null))}
      />
    </div>
  );
}

function NoteForm({ note, onDone }: { note: Note | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(noteSchema);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf(note?.files ?? []));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : saveNote({ ...values, id: note?.id ?? "", files: files.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextField name="title" label={t("ops.notes.title")} help={t("ops.notes.titleHelp", { max: TITLE_MAX })} maxLength={TITLE_MAX} defaultValue={note?.title} error={form.fieldError("title")} />
      <TextArea name="description" label={t("ops.notes.text")} help={t("ops.notes.textHelp", { max: TEXT_MAX })} maxLength={TEXT_MAX} rows={5} defaultValue={note?.description} error={form.fieldError("description")} />
      <FilesField place="note" initial={note?.files ?? []} onChange={setFiles} onBusyChange={setBusy} />
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={note ? t("ops.common.saveChanges") : t("ops.notes.add")} busy={form.pending || busy} />
    </form>
  );
}
