"use client";

import { Pencil, Plus, ScrollText, Trash2 } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { HtmlView } from "@/components/content/html-view";
import { RichTextEditor } from "@/components/content/rich-text-editor";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { InstructionFilters } from "@/lib/time/filters";
import { htmlLang } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { instructionSchema, TITLE_MAX } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { deleteInstruction, saveInstruction } from "@/server/actions/time-setup";

import { SiteFilter } from "./parts";

/** An instruction with its text already cleaned on the server. */
export type InstructionRow = { id: string; title: string; html: string; site: { id: string; name: string } | null };
export type InstructionCan = { add: boolean; edit: boolean; remove: boolean; staffNote: boolean };

const DESCRIPTION_MAX = 20_000;

export function InstructionsView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  can,
  site,
}: {
  rows: InstructionRow[];
  total: number;
  totalPages: number;
  filters: InstructionFilters;
  sites: Option[] | null;
  can: InstructionCan;
  site?: string;
}) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, site: filters.site, limit: filters.limit, page: filters.page });
  const [open, setOpen] = useState<InstructionRow | null>(null);
  const [form, setForm] = useState<InstructionRow | "new" | null>(null);
  const filtered = Boolean(filters.search || filters.site);
  const clear = () => list.go({ search: "", site: "" });
  const actions: [RowAction<InstructionRow>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.instructions.openLabel", { title: row.title }), onClick: (row) => setOpen(row) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.instructions")}
        description={site ? t("time.instructions.siteIntro", { site }) : t("time.instructions.intro")}
        action={
          can.add ? (
            <Button icon={Plus} onClick={() => setForm("new")}>
              {t("time.instructions.add")}
            </Button>
          ) : null
        }
      />
      {can.staffNote ? <Notice kind="info">{t("time.instructions.staffNote")}</Notice> : null}
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("time.instructions.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : can.add ? (
              <Button icon={Plus} onClick={() => setForm("new")}>
                {t("time.instructions.add")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.instructions.filtered") : t("time.instructions.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.instructions")}
          actions={actions}
          columns={[
            { key: "title", header: t("time.instructions.title"), primary: true, cell: (row) => <bdi className="break-words">{row.title}</bdi> },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {open ? (
        <InstructionDetails
          row={open}
          can={can}
          onClose={() => setOpen(null)}
          onEdit={() => {
            setForm(open);
            setOpen(null);
          }}
        />
      ) : null}
      {form ? (
        <FormDialog open title={form === "new" ? t("time.instructions.addTitle") : t("time.instructions.editTitle", { title: form.title })} onClose={() => setForm(null)}>
          <InstructionForm row={form === "new" ? null : form} sites={sites} onDone={() => setForm(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function InstructionDetails({ row, can, onClose, onEdit }: { row: InstructionRow; can: InstructionCan; onClose: () => void; onEdit: () => void }) {
  const { t } = useI18n();
  const action = useAreaAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <FormDialog open={!confirm} title={row.title} onClose={onClose}>
        <div className="flex flex-col gap-6">
          <p className="text-body text-fg-muted">
            {t("time.common.site")}: <bdi className="text-fg">{row.site?.name || t("time.common.notSet")}</bdi>
          </p>
          <HtmlView html={row.html} lang={htmlLang(row.html)} />
          {can.edit || can.remove ? (
            <ButtonRow>
              {can.remove ? (
                <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>
                  {t("time.instructions.delete")}
                </Button>
              ) : null}
              {can.edit ? (
                <Button icon={Pencil} onClick={onEdit}>
                  {t("time.instructions.edit")}
                </Button>
              ) : null}
            </ButtonRow>
          ) : null}
        </div>
      </FormDialog>
      <ConfirmDialog
        open={confirm}
        title={t("time.instructions.deleteTitle", { title: row.title })}
        message={t("time.instructions.deleteMessage")}
        confirmLabel={t("time.instructions.deleteConfirm")}
        cancelLabel={t("time.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => action.run(() => deleteInstruction({ id: row.id, title: row.title }), onClose)}
      />
    </>
  );
}

function InstructionForm({ row, sites, onDone }: { row: InstructionRow | null; sites: Option[] | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useServerForm(instructionSchema);
  const [html, setHtml] = useState(row?.html ?? "");
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveInstruction({ ...values, id: row?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {sites === null ? <Notice kind="error">{t("time.common.sitesFailed")}</Notice> : null}
      <Select
        name="site"
        label={t("time.common.site")}
        placeholder={t("time.common.chooseSite")}
        options={sites ?? (row?.site ? [{ value: row.site.id, label: row.site.name }] : [])}
        defaultValue={row?.site?.id ?? ""}
        error={form.fieldError("site")}
      />
      <TextField
        name="title"
        label={t("time.instructions.title")}
        help={t("time.instructions.titleHelp", { max: TITLE_MAX })}
        maxLength={TITLE_MAX}
        defaultValue={row?.title}
        error={form.fieldError("title")}
      />
      <input type="hidden" name="description" value={html} />
      <RichTextEditor
        id="instruction-description"
        label={t("time.instructions.text")}
        help={t("time.instructions.textHelp")}
        value={html}
        onChange={setHtml}
        lang={locale}
        max={DESCRIPTION_MAX}
        error={form.fieldError("description")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={onDone}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" busy={form.pending}>
          {row ? t("time.common.saveChanges") : t("time.instructions.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
