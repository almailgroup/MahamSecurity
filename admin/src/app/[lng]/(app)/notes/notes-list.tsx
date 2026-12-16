"use client";

import { ArrowRight, NotebookPen, Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { FormDialog } from "@/components/companies/form-dialog";
import { MessageMedia } from "@/components/comms/message-media";
import { TabLinks } from "@/components/comms/tab-links";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import type { Note, NoteFilters, NoteView } from "@/lib/notes/notes";
import { listHref, pageCount, type PageMeta } from "@/lib/team/list-params";
import { deleteNote } from "@/server/actions/notes";

import { NoteForm } from "./note-form";
import { isolate } from "@/lib/comms/bidi";

const viewWords: Record<NoteView, MessageKey> = {
  owner: "notes.views.owner",
  subAdmins: "notes.views.subAdmins",
  companies: "notes.views.companies",
  sites: "notes.views.sites",
  supervisors: "notes.views.supervisors",
  employees: "notes.views.employees",
};

type Dialog = { kind: "view"; note: Note } | { kind: "add" } | { kind: "edit"; note: Note } | { kind: "delete"; note: Note } | null;

export function NotesList({
  notes,
  meta,
  filters,
  views,
  ownView,
  viewerId,
  base,
  imageBase,
}: {
  notes: Note[];
  meta: PageMeta;
  filters: NoteFilters;
  views: readonly NoteView[];
  ownView: NoteView;
  viewerId: string;
  base: string;
  imageBase: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const by = filters.view === ownView ? "" : filters.view;
  const list = useListUrl({ by, search: filters.search, limit: filters.limit, page: filters.page });
  const action = useTeamAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const mine = (note: Note) => note.writerId === viewerId;
  const close = () => setDialog(null);
  const afterSave = () => {
    setDialog(null);
    // A new or changed note is in your own view: show it there.
    if (filters.view !== ownView || filters.page !== 1 || filters.search) router.push(listHref(base, { limit: filters.limit }), { scroll: false });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <TabLinks
          label={t("notes.views.label")}
          current={filters.view}
          tabs={views.map((view) => ({
            id: view,
            label: t(viewWords[view]),
            href: listHref(base, { by: view === ownView ? "" : view, limit: filters.limit }),
          }))}
        />
        <Button ref={addButton} variant="primary" size="lg" icon={Plus} className="w-full flex-none md:w-auto" onClick={() => setDialog({ kind: "add" })}>
          {t("notes.add")}
        </Button>
      </div>

      <FilterBar
        label={t("notes.filters.label")}
        active={Boolean(filters.search)}
        onClear={() => list.go({ search: "" })}
        summary={t("notes.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("notes.filters.search")}
          placeholder={t("notes.filters.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <PageSizeSelect label={t("notes.filters.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {notes.length === 0 ? (
        <EmptyState icon={NotebookPen}>{filters.search ? t("notes.empty.filtered") : t("notes.empty.none")}</EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t(viewWords[filters.view])}
            rows={notes}
            rowKey={(note) => note.id}
            columns={[
              {
                key: "title",
                header: t("notes.columns.title"),
                primary: true,
                cell: (note) => (
                  <span className="flex flex-col gap-1">
                    <span dir="auto" className="break-words">
                      {note.title || t("notes.noTitle")}
                    </span>
                    {note.description ? (
                      <span dir="auto" className="line-clamp-2 max-w-md text-caption font-normal break-words text-fg-muted">
                        {note.description}
                      </span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: "writer",
                header: t("notes.columns.writer"),
                cell: (note) => (
                  <span className="flex flex-col gap-1">
                    <bdi className="break-words">{mine(note) ? t("notes.you") : note.writer || t("notes.unknownWriter")}</bdi>
                    {note.company || note.site ? (
                      <span className="text-caption break-words text-fg-muted">{[note.site, note.company].filter(Boolean).join(" · ")}</span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: "files",
                header: t("notes.columns.files"),
                cell: (note) =>
                  note.files.length > 0 ? (
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      <Paperclip aria-hidden="true" className="size-4" />
                      {t("notes.fileCount", { count: note.files.length })}
                    </span>
                  ) : (
                    <span className="text-fg-muted">{t("notes.noFiles")}</span>
                  ),
              },
              {
                key: "created",
                header: t("notes.columns.created"),
                nowrap: true,
                cell: (note) => <LocalDateTime value={note.createdAt} />,
              },
            ]}
            actions={[
              {
                label: t("notes.open"),
                icon: ArrowRight,
                variant: "secondary",
                accessibleLabel: (note) => `${t("notes.open")}: ${note.title}`,
                onClick: (note) => setDialog({ kind: "view", note }),
              },
            ]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <FormDialog open={dialog?.kind === "view"} title={dialog?.kind === "view" ? dialog.note.title || t("notes.noTitle") : ""} onClose={close}>
        {dialog?.kind === "view" ? (
          <div className="flex flex-col gap-5">
            <p className="text-label text-fg-muted">
              {t("notes.writtenBy", { name: mine(dialog.note) ? t("notes.you") : dialog.note.writer || t("notes.unknownWriter") })}
              {" · "}
              <LocalDateTime value={dialog.note.createdAt} />
            </p>
            {dialog.note.description ? (
              <p dir="auto" className="text-body whitespace-pre-wrap break-words text-fg">
                {dialog.note.description}
              </p>
            ) : null}
            {dialog.note.files.length > 0 ? (
              <div className="flex flex-col gap-2">
                <h3 className="text-label font-semibold text-fg">{t("notes.form.files")}</h3>
                <MessageMedia items={dialog.note.files.map((file) => ({ key: file.key, name: file.name }))} baseUrl={imageBase} />
              </div>
            ) : null}
            {mine(dialog.note) ? (
              <ButtonRow stack="always">
                <Button variant="secondary" size="lg" icon={Pencil} onClick={() => setDialog({ kind: "edit", note: dialog.note })}>
                  {t("notes.edit")}
                </Button>
                <Button variant="danger" size="lg" icon={Trash2} onClick={() => setDialog({ kind: "delete", note: dialog.note })}>
                  {t("notes.delete")}
                </Button>
              </ButtonRow>
            ) : (
              <p className="text-caption text-fg-muted">{t("notes.onlyWriter")}</p>
            )}
          </div>
        ) : null}
      </FormDialog>

      <FormDialog
        open={dialog?.kind === "add" || dialog?.kind === "edit"}
        title={dialog?.kind === "edit" ? t("notes.form.editTitle", { title: isolate(dialog.note.title, locale) }) : t("notes.form.addTitle")}
        onClose={close}
      >
        {dialog?.kind === "add" || dialog?.kind === "edit" ? (
          <NoteForm note={dialog.kind === "edit" ? dialog.note : null} imageBase={imageBase} onDone={afterSave} onCancel={close} />
        ) : null}
      </FormDialog>

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        title={t("notes.deleteDialog.title", { title: dialog?.kind === "delete" ? isolate(dialog.note.title, locale) : "" })}
        message={t("notes.deleteDialog.message")}
        confirmLabel={t("notes.deleteDialog.confirm")}
        cancelLabel={t("notes.deleteDialog.cancel")}
        busy={action.busy !== null}
        returnFocusTo={addButton}
        onCancel={close}
        onConfirm={() => {
          if (dialog?.kind !== "delete") return;
          const note = dialog.note;
          action.run(note.id, () => deleteNote({ noteId: note.id, title: note.title }), close, close);
        }}
      />
    </div>
  );
}
