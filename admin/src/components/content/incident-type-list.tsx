"use client";

import { Check, Pencil, Plus, Power, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { pageCount, type PageMeta } from "@/lib/companies/list";
import { checkIncidentType, INCIDENT_NAME, type IncidentType } from "@/lib/content/incident-types";
import { CONTENT_LANGS, emptyLangText, pickLang, type LangText } from "@/lib/content/languages";
import { goToSignIn } from "@/lib/use-server-form";
import { saveIncidentType, toggleIncidentType } from "@/server/actions/incident-types";

import { langDir } from "./language-tabs";

type Filters = { search: string; status: "" | "active" | "off"; page: number; limit: number };

/** Incident types: search in all languages, status, add and edit in a small form, turn on or off. */
export function IncidentTypeList({
  rows,
  meta,
  filters,
  canAdd,
  canEdit,
  title,
  description,
}: {
  rows: IncidentType[];
  meta: PageMeta;
  filters: Filters;
  canAdd: boolean;
  canEdit: boolean;
  title: string;
  description: string;
}) {
  const { t, locale } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const action = useAreaAction();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<IncidentType | "new" | null>(null);
  const filtered = Boolean(filters.search || filters.status);
  const nameOf = (row: IncidentType) => pickLang(row.name, locale);

  const actions: [RowAction<IncidentType>] | [] = canEdit
    ? [
        {
          label: t("incidentTypes.list.edit"),
          icon: Pencil,
          accessibleLabel: (row) => t("incidentTypes.list.editLabel", { name: nameOf(row) }),
          onClick: (row) => setEditing(row),
        },
      ]
    : [];

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        action={
          canAdd ? (
            <Button size="lg" icon={Plus} onClick={() => setEditing("new")}>
              {t("incidentTypes.add")}
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-6">
        <FilterBar
          label={t("incidentTypes.filters.label")}
          active={filtered}
          onClear={() => list.go({ search: "", status: "" })}
          summary={t("incidentTypes.results", { count: meta.total })}
        >
          <DebouncedSearch
            label={t("incidentTypes.filters.search")}
            help={t("incidentTypes.filters.searchHelp")}
            value={filters.search}
            onSearch={(search) => list.go({ search })}
          />
          <Select
            label={t("incidentTypes.filters.status")}
            value={list.shown.status}
            onChange={(event) => list.go({ status: event.target.value as Filters["status"] })}
            options={[
              { value: "", label: t("common.all") },
              { value: "active", label: t("incidentTypes.status.on") },
              { value: "off", label: t("incidentTypes.status.off") },
            ]}
          />
          <PageSizeSelect label={t("incidentTypes.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
        </FilterBar>

        {rows.length === 0 ? (
          <EmptyState icon={TriangleAlert}>{filtered ? t("incidentTypes.empty.filtered") : t("incidentTypes.empty.none")}</EmptyState>
        ) : (
          <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
            <DataList
              caption={t("incidentTypes.caption")}
              rows={rows}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: "name",
                  header: t("incidentTypes.list.name"),
                  primary: true,
                  cell: (row) => (
                    <span className="font-semibold">
                      <bdi>{nameOf(row)}</bdi>
                    </span>
                  ),
                },
                {
                  key: "translations",
                  header: t("incidentTypes.list.translations"),
                  cell: (row) => (
                    <span className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-fg-muted">
                      {CONTENT_LANGS.filter((code) => row.name[code] && row.name[code] !== nameOf(row)).map((code) => (
                        <span key={code}>
                          <span className="font-medium">{t(`content.langs.${code}`)}:</span>{" "}
                          <bdi lang={code}>{row.name[code]}</bdi>
                        </span>
                      ))}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: t("incidentTypes.list.status"),
                  cell: (row) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <StatusBadge tone={row.active ? "success" : "neutral"}>
                        {row.active ? t("incidentTypes.status.on") : t("incidentTypes.status.off")}
                      </StatusBadge>
                      {canEdit ? (
                        <Button
                          variant="ghost"
                          size="md"
                          icon={Power}
                          busy={action.pending && busyId === row.id}
                          aria-label={
                            row.active
                              ? t("incidentTypes.status.turnOffLabel", { name: nameOf(row) })
                              : t("incidentTypes.status.turnOnLabel", { name: nameOf(row) })
                          }
                          onClick={() => {
                            setBusyId(row.id);
                            action.run(() => toggleIncidentType({ id: row.id }));
                          }}
                        >
                          {row.active ? t("incidentTypes.status.turnOff") : t("incidentTypes.status.turnOn")}
                        </Button>
                      ) : null}
                    </span>
                  ),
                },
              ]}
              actions={actions}
            />
          </div>
        )}

        <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />
        <p className="text-caption text-fg-muted">{t("incidentTypes.noDelete")}</p>
      </div>

      <FormDialog
        open={editing !== null}
        title={
          editing === "new" || editing === null
            ? t("incidentTypes.form.addTitle")
            : t("incidentTypes.form.editTitle", { name: nameOf(editing) })
        }
        onClose={() => setEditing(null)}
      >
        <IncidentTypeForm
          key={editing === "new" || editing === null ? "new" : editing.id}
          entry={editing === "new" || editing === null ? null : editing}
          onDone={() => setEditing(null)}
        />
      </FormDialog>
    </>
  );
}

function IncidentTypeForm({ entry, onDone }: { entry: IncidentType | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [name, setName] = useState<LangText>(entry?.name ?? emptyLangText());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const fieldId = (lang: string) => `incident-name-${lang}`;

  const showErrors = (fields: Record<string, string>) => {
    setErrors(fields);
    const first = CONTENT_LANGS.find((code) => fields[`name.${code}`]);
    if (first) window.setTimeout(() => document.getElementById(fieldId(first))?.focus(), 0);
  };

  const save = () => {
    setProblem(null);
    const problems = checkIncidentType(name);
    const keys = Object.entries(problems).filter((entry): entry is [string, NonNullable<(typeof entry)[1]>] => Boolean(entry[1]));
    if (keys.length > 0) {
      showErrors(Object.fromEntries(keys.map(([field, key]) => [field, t(key)])));
      return;
    }
    startTransition(async () => {
      const result = await saveIncidentType({ id: entry?.id, name });
      if (result.ok) {
        if (result.message) toast.success(result.message);
        onDone();
        return;
      }
      if (result.error.kind === "signedOut") {
        goToSignIn(locale);
        return;
      }
      if (result.error.kind === "fields") {
        const known = Object.fromEntries(Object.entries(result.error.fields).filter(([field]) => field.startsWith("name.")));
        if (Object.keys(known).length > 0) showErrors(known);
        else setProblem({ kind: "message", message: Object.values(result.error.fields).join(" ") });
        return;
      }
      setProblem(result.error);
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg-muted">{t("incidentTypes.form.intro")}</p>
      {CONTENT_LANGS.map((code, index) => (
        <TextField
          key={code}
          id={fieldId(code)}
          label={t("incidentTypes.form.name", { lang: t(`content.langs.${code}`) })}
          help={index === 0 ? t("incidentTypes.form.nameHelp") : undefined}
          error={errors[`name.${code}`]}
          value={name[code]}
          onChange={(event) => {
            const value = event.target.value;
            setName((current) => ({ ...current, [code]: value }));
            setErrors((current) => {
              const next = { ...current };
              delete next[`name.${code}`];
              return next;
            });
          }}
          lang={code}
          dir={langDir(code)}
          maxLength={INCIDENT_NAME.max}
          autoComplete="off"
          autoFocus={index === 0}
        />
      ))}
      <FormProblem problem={problem} onRetry={save} retrying={pending} />
      <ButtonRow>
        <Button type="submit" size="lg" icon={entry ? Check : Plus} busy={pending}>
          {entry ? t("incidentTypes.form.saveEdit") : t("incidentTypes.form.saveAdd")}
        </Button>
        <Button type="button" variant="secondary" size="lg" onClick={onDone}>
          {t("incidentTypes.form.cancel")}
        </Button>
      </ButtonRow>
    </form>
  );
}
