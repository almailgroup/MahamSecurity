"use client";

import { FolderOpen, Pencil, Plus, SearchCheck, Trash2, Undo2, UserMinus, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { TabLinks } from "@/components/comms/tab-links";
import { DialogButtons } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError, ActionResult } from "@/lib/action-result";
import { listHref } from "@/lib/companies/list";
import {
  GRACE_MAX,
  GRACE_MIN,
  GRACE_VIEWS,
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  graceSchema,
  groupSchema,
  memberSchema,
  type Grace,
  type GraceBaseline,
  type GraceFilters,
  type GraceGroup,
  type GracePerson,
  type GracePreview,
  type GraceRule,
  type GraceScope,
  type GroupMember,
} from "@/lib/setup/grace";
import type { Option, Workforce } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { addGroupMember, deleteGroup, removeGrace, removeGroupMember, saveGrace, saveGroup } from "@/server/actions/setup-grace";

import { NumberBox, useDuration } from "./parts";

type GraceSite = { id: string; name: string; active: boolean };

export type GraceList =
  | { kind: "company" }
  | { kind: "sites"; rows: GraceSite[]; rules: Record<string, GraceRule> | null; total: number; totalPages: number }
  | { kind: "people"; rows: GracePerson[]; rules: Record<string, GraceRule> | null; total: number; totalPages: number }
  | { kind: "groups"; rows: GraceGroup[]; total: number; totalPages: number }
  | { kind: "check"; people: Option[] | null; preview: GracePreview | null; failed: string };

/** "Late: 15 minutes · Early: 10 minutes". */
function useGraceText() {
  const { t } = useI18n();
  const duration = useDuration();
  // "10 minutes" stays on one line.
  const kept = (minutes: number) => duration(minutes).replace(/ /g, "\u00a0");
  return (grace: Grace) => t("setup.grace.summary", { late: kept(grace.late), early: kept(grace.early) });
}

/** "A check-in up to 10 minutes after the shift starts is not late.", or for 0 "Any check-in after the shift starts is late." */
function useGraceSentence() {
  const { t } = useI18n();
  const duration = useDuration();
  return (key: "late" | "early", minutes: number) => (minutes === 0 ? t(`setup.grace.${key}.none`) : t(`setup.grace.${key}.says`, { duration: duration(minutes) }));
}

/* Setting a grace ------------------------------------------------------------------------------ */

type Target = { scope: GraceScope; targetId: string; name: string; grace: Grace };

function GraceForm({ target, workforce, save, onDone, inDialog }: { target: Target; workforce: Workforce; save: string; onDone?: () => void; inDialog?: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const sentence = useGraceSentence();
  const form = useServerForm(graceSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveGrace({ ...values, scope: target.scope, targetId: target.targetId, workforce }),
        (result) => {
          toast.success(result.message ?? t("setup.grace.saved"));
          onDone?.();
        },
      )}
      className="flex flex-col gap-5"
    >
      <div className={inDialog ? "flex flex-col gap-5" : "grid grid-cols-1 gap-5 lg:grid-cols-2"}>
        <NumberBox name="late" label={t("setup.grace.late.label")} defaultValue={target.grace.late} min={GRACE_MIN} max={GRACE_MAX} says={(minutes) => sentence("late", minutes)} error={form.fieldError("late")} />
        <NumberBox name="early" label={t("setup.grace.early.label")} defaultValue={target.grace.early} min={GRACE_MIN} max={GRACE_MAX} says={(minutes) => sentence("early", minutes)} error={form.fieldError("early")} />
      </div>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      {inDialog ? (
        <DialogButtons onCancel={() => onDone?.()} cancel={t("time.common.cancel")} save={save} busy={form.pending} />
      ) : (
        <ButtonRow>
          <Button type="submit" busy={form.pending}>
            {save}
          </Button>
        </ButtonRow>
      )}
    </form>
  );
}

function GraceDialog({ target, workforce, onClose }: { target: Target | null; workforce: Workforce; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <FormDialog open={target !== null} title={target ? t("setup.grace.setTitle", { name: target.name }) : ""} onClose={onClose}>
      {target ? <GraceForm target={target} workforce={workforce} save={t("setup.grace.save")} onDone={onClose} inDialog /> : null}
    </FormDialog>
  );
}

/** Asks before a rule is removed; the person or site follows the next rule again. */
function useRemoveGrace() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [removing, setRemoving] = useState<{ id: string; name: string; next: "site" | "group" | "person" } | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const confirm = () =>
    startBusy(async () => {
      if (!removing) return;
      setProblem(null);
      const result = await removeGrace({ id: removing.id });
      setRemoving(null);
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("setup.grace.removed"));
    });
  const dialog = (
    <ConfirmDialog
      open={removing !== null}
      title={removing ? t("setup.grace.removeTitle", { name: removing.name }) : ""}
      message={removing ? t("setup.grace.removeMessage", { name: removing.name, next: t(`setup.grace.next.${removing.next}`) }) : ""}
      confirmLabel={t("setup.grace.removeConfirm")}
      cancelLabel={t("setup.grace.keep")}
      busy={busy}
      onConfirm={confirm}
      onCancel={() => setRemoving(null)}
    />
  );
  return { ask: setRemoving, problem, dialog };
}

/** The grace a row has: its own rule, or what it follows. */
function GraceCell({ rule, follows, fallback }: { rule: Grace | null; follows: string; fallback?: Grace }) {
  const { t } = useI18n();
  const text = useGraceText();
  if (rule) {
    return (
      <span className="flex min-w-48 flex-col items-start gap-1">
        <StatusBadge tone="info">{t("setup.grace.own")}</StatusBadge>
        <span>{text(rule)}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-48 flex-col gap-1 text-fg-muted">
      <span>{follows}</span>
      {fallback ? <span className="text-label">{text(fallback)}</span> : null}
    </span>
  );
}

/* The page -------------------------------------------------------------------------------------- */

export function GraceView({ filters, baseline, canEdit, base, list }: { filters: GraceFilters; baseline: GraceBaseline; canEdit: boolean; base: string; list: GraceList }) {
  const { t } = useI18n();
  const router = useRouter();
  const workforce = filters.workforce;
  const href = (view: string) => listHref(base, { workforce: workforce === "supervisor" ? "supervisor" : "", view: view === "company" ? "" : view });
  const tabs = GRACE_VIEWS.map((view) => ({
    id: view,
    label: view === "people" ? t(`setup.grace.views.people.${workforce}`) : t(`setup.grace.views.${view}`),
    href: href(view),
  }));
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">{t("setup.grace.intro")}</p>
      <div className="max-w-sm">
        <WorkforceSelect
          value={workforce}
          onChange={(next) => router.replace(listHref(base, { workforce: next === "supervisor" ? "supervisor" : "", view: filters.view === "company" ? "" : filters.view }), { scroll: false })}
        />
      </div>
      <Notice kind="info">{t(`setup.grace.order.${workforce}`)}</Notice>
      {canEdit ? null : <Notice kind="info">{t("setup.settings.readOnly")}</Notice>}
      <TabLinks tabs={tabs} current={filters.view} label={t("setup.grace.viewsLabel")} />
      {list.kind === "company" ? <CompanyGrace baseline={baseline} workforce={workforce} canEdit={canEdit} /> : null}
      {list.kind === "sites" ? <SitesGrace list={list} filters={filters} baseline={baseline} canEdit={canEdit} /> : null}
      {list.kind === "people" ? <PeopleGrace list={list} filters={filters} canEdit={canEdit} /> : null}
      {list.kind === "groups" ? <GroupsGrace list={list} filters={filters} base={base} canEdit={canEdit} /> : null}
      {list.kind === "check" ? <CheckGrace list={list} filters={filters} /> : null}
    </div>
  );
}

function CompanyGrace({ baseline, workforce, canEdit }: { baseline: GraceBaseline; workforce: Workforce; canEdit: boolean }) {
  const { t } = useI18n();
  const sentence = useGraceSentence();
  return (
    <Section id="grace-company" title={t("setup.grace.company.title")} description={t(`setup.grace.company.description.${workforce}`)}>
      {baseline.source === "DEFAULT" ? <Notice kind="info">{t("setup.grace.company.fallback")}</Notice> : null}
      {canEdit ? (
        <GraceForm key={workforce} target={{ scope: "COMPANY", targetId: "", name: "", grace: baseline }} workforce={workforce} save={t("setup.grace.company.save")} />
      ) : (
        <dl className="flex flex-col gap-4">
          {(["late", "early"] as const).map((key) => (
            <div key={key} className="flex flex-col gap-1">
              <dt className="text-body font-semibold text-fg">{t(`setup.grace.${key}.label`)}</dt>
              <dd className="text-body text-fg-muted">{sentence(key, baseline[key])}</dd>
            </div>
          ))}
        </dl>
      )}
    </Section>
  );
}

/** Search and page size of a grace list, in the address. */
function useGraceList(filters: GraceFilters) {
  return useListUrl({
    workforce: filters.workforce === "supervisor" ? "supervisor" : "",
    view: filters.view,
    search: filters.search,
    limit: filters.limit,
    page: filters.page,
  });
}

function ListControls({ list, filters, total, searchLabel }: { list: ReturnType<typeof useGraceList>; filters: GraceFilters; total: number; searchLabel: string }) {
  const { t } = useI18n();
  return (
    <FilterBar label={t("time.filters.label")} active={Boolean(filters.search)} onClear={() => list.go({ search: "" })} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
      <DebouncedSearch label={searchLabel} value={filters.search} onSearch={(search) => list.go({ search })} />
      <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
    </FilterBar>
  );
}

function SitesGrace({ list: data, filters, baseline, canEdit }: { list: Extract<GraceList, { kind: "sites" }>; filters: GraceFilters; baseline: GraceBaseline; canEdit: boolean }) {
  const { t } = useI18n();
  const list = useGraceList(filters);
  const [target, setTarget] = useState<Target | null>(null);
  const removal = useRemoveGrace();
  const rules = data.rules ?? {};
  const actions: [RowAction<GraceSite>, RowAction<GraceSite>] | [] = canEdit
    ? [
        {
          label: t("setup.grace.change"),
          icon: Pencil,
          accessibleLabel: (row) => t("setup.grace.sites.changeLabel", { name: row.name }),
          onClick: (row) => setTarget({ scope: "SITE", targetId: row.id, name: row.name, grace: rules[row.id] ?? baseline }),
        },
        {
          label: t("setup.grace.sites.remove"),
          icon: Undo2,
          variant: "ghost",
          accessibleLabel: (row) => t("setup.grace.sites.removeLabel", { name: row.name }),
          hidden: (row) => !rules[row.id],
          onClick: (row) => removal.ask({ id: rules[row.id]!.id, name: row.name, next: "site" }),
        },
      ]
    : [];
  const columns: DataColumn<GraceSite>[] = [
    { key: "site", header: t("setup.grace.sites.site"), primary: true, cell: (row) => <bdi>{row.name}</bdi> },
    { key: "grace", header: t("setup.grace.grace"), cell: (row) => <GraceCell rule={rules[row.id] ?? null} follows={t("setup.grace.sites.followsCompany")} fallback={baseline} /> },
  ];
  return (
    <Section id="grace-sites" title={t("setup.grace.views.sites")} description={t("setup.grace.sites.description")}>
      <ListControls list={list} filters={filters} total={data.total} searchLabel={t("setup.grace.sites.search")} />
      {data.rules === null ? <Notice kind="error">{t("time.common.loadFailed")}</Notice> : null}
      <FormProblem problem={removal.problem} />
      {data.rows.length === 0 ? (
        <EmptyState icon={SearchCheck}>{filters.search ? t("setup.grace.sites.filtered") : t("setup.grace.sites.empty")}</EmptyState>
      ) : (
        <DataList rows={data.rows} rowKey={(row) => row.id} caption={t("setup.grace.views.sites")} columns={columns} actions={actions} />
      )}
      <Pagination page={filters.page} totalPages={data.totalPages} hrefForPage={list.hrefForPage} />
      <GraceDialog target={target} workforce={filters.workforce} onClose={() => setTarget(null)} />
      {removal.dialog}
    </Section>
  );
}

function PeopleGrace({ list: data, filters, canEdit }: { list: Extract<GraceList, { kind: "people" }>; filters: GraceFilters; canEdit: boolean }) {
  const { t } = useI18n();
  const list = useGraceList(filters);
  const [target, setTarget] = useState<Target | null>(null);
  const removal = useRemoveGrace();
  const rules = data.rules ?? {};
  const title = t(`setup.grace.views.people.${filters.workforce}`);
  const actions: [RowAction<GracePerson>, RowAction<GracePerson>] | [] = canEdit
    ? [
        {
          label: t("setup.grace.change"),
          icon: Pencil,
          accessibleLabel: (row) => t("setup.grace.people.changeLabel", { name: row.name }),
          onClick: (row) => setTarget({ scope: "GUARD", targetId: row.id, name: row.name, grace: rules[row.id] ?? { late: 15, early: 15 } }),
        },
        {
          label: t("setup.grace.people.remove"),
          icon: Undo2,
          variant: "ghost",
          accessibleLabel: (row) => t("setup.grace.people.removeLabel", { name: row.name }),
          hidden: (row) => !rules[row.id],
          onClick: (row) => removal.ask({ id: rules[row.id]!.id, name: row.name, next: "person" }),
        },
      ]
    : [];
  const columns: DataColumn<GracePerson>[] = [
    {
      key: "person",
      header: t("time.common.person"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-40 flex-col">
          <bdi>{row.name}</bdi>
          {row.number || row.site ? (
            <span className="text-label font-normal text-fg-muted">
              {row.number ? <bdi dir="ltr">{row.number}</bdi> : null}
              {row.number && row.site ? " · " : null}
              {row.site ? <bdi>{row.site}</bdi> : null}
            </span>
          ) : null}
        </span>
      ),
    },
    { key: "grace", header: t("setup.grace.grace"), cell: (row) => <GraceCell rule={rules[row.id] ?? null} follows={t("setup.grace.people.followsOther")} /> },
  ];
  return (
    <Section id="grace-people" title={title} description={t("setup.grace.people.description")}>
      <ListControls list={list} filters={filters} total={data.total} searchLabel={t("setup.grace.people.search")} />
      {data.rules === null ? <Notice kind="error">{t("time.common.loadFailed")}</Notice> : null}
      <FormProblem problem={removal.problem} />
      {data.rows.length === 0 ? (
        <EmptyState icon={Users}>{filters.search ? t("setup.grace.people.filtered") : t(`setup.grace.people.empty.${filters.workforce}`)}</EmptyState>
      ) : (
        <DataList rows={data.rows} rowKey={(row) => row.id} caption={title} columns={columns} actions={actions} />
      )}
      <Pagination page={filters.page} totalPages={data.totalPages} hrefForPage={list.hrefForPage} />
      <GraceDialog target={target} workforce={filters.workforce} onClose={() => setTarget(null)} />
      {removal.dialog}
    </Section>
  );
}

/* Groups --------------------------------------------------------------------------------------- */

function GroupForm({ group, workforce, onCancel, onSaved }: { group: GraceGroup | null; workforce: Workforce; onCancel: () => void; onSaved: (id: string, message: string) => void }) {
  const { t } = useI18n();
  const form = useServerForm(groupSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveGroup({ ...values, id: group?.id ?? "", workforce }),
        (result) => onSaved(result.data.id, result.message ?? ""),
      )}
      className="flex flex-col gap-5"
    >
      <TextField name="name" label={t("setup.grace.groups.name")} help={t("setup.grace.groups.nameHelp")} defaultValue={group?.name ?? ""} maxLength={GROUP_NAME_MAX} autoComplete="off" error={form.fieldError("name")} />
      <TextArea
        name="description"
        label={t("setup.grace.groups.groupDescription")}
        optional
        help={t("setup.grace.groups.descriptionHelp")}
        defaultValue={group?.description ?? ""}
        maxLength={GROUP_DESCRIPTION_MAX}
        error={form.fieldError("description")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel} cancel={t("time.common.cancel")} save={t("setup.grace.groups.save")} busy={form.pending} />
    </form>
  );
}

function GroupDialog({ open, group, workforce, onClose, onSaved }: { open: boolean; group: GraceGroup | null; workforce: Workforce; onClose: () => void; onSaved: (id: string, message: string) => void }) {
  const { t } = useI18n();
  return (
    <FormDialog open={open} title={group ? t("setup.grace.groups.editTitle") : t("setup.grace.groups.addTitle")} onClose={onClose}>
      {open ? <GroupForm group={group} workforce={workforce} onCancel={onClose} onSaved={onSaved} /> : null}
    </FormDialog>
  );
}

const groupHref = (base: string, id: string, workforce: Workforce) => listHref(`${base}/groups/${id}`, { workforce: workforce === "supervisor" ? "supervisor" : "" });

function GroupsGrace({ list: data, filters, base, canEdit }: { list: Extract<GraceList, { kind: "groups" }>; filters: GraceFilters; base: string; canEdit: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const list = useGraceList(filters);
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const open: RowAction<GraceGroup> = {
    label: t("setup.grace.groups.open"),
    icon: FolderOpen,
    accessibleLabel: (row) => t("setup.grace.groups.openLabel", { name: row.name }),
    href: (row) => groupHref(base, row.id, filters.workforce),
  };
  const change: RowAction<GraceGroup> = {
    label: t("setup.grace.change"),
    icon: Pencil,
    variant: "ghost",
    accessibleLabel: (row) => t("setup.grace.people.changeLabel", { name: row.name }),
    onClick: (row) => setTarget({ scope: "GROUP", targetId: row.id, name: row.name, grace: row.rule ?? { late: 15, early: 15 } }),
  };
  const actions: [RowAction<GraceGroup>, RowAction<GraceGroup>] | [RowAction<GraceGroup>] = canEdit ? [open, change] : [open];
  const columns: DataColumn<GraceGroup>[] = [
    {
      key: "group",
      header: t("setup.grace.groups.group"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-40 flex-col">
          <bdi>{row.name}</bdi>
          {row.description ? <bdi className="line-clamp-2 text-label font-normal text-fg-muted">{row.description}</bdi> : null}
        </span>
      ),
    },
    { key: "members", header: t("setup.grace.groups.membersTitle"), nowrap: true, cell: (row) => t("setup.grace.groups.members", { count: row.memberCount }) },
    { key: "grace", header: t("setup.grace.grace"), cell: (row) => <GraceCell rule={row.rule} follows={t("setup.grace.groups.followsSite")} /> },
  ];
  return (
    <Section id="grace-groups" title={t("setup.grace.views.groups")} description={t("setup.grace.groups.description")}>
      {canEdit ? (
        <ButtonRow>
          <Button icon={Plus} variant="secondary" onClick={() => setAdding(true)}>
            {t("setup.grace.groups.add")}
          </Button>
        </ButtonRow>
      ) : null}
      <ListControls list={list} filters={filters} total={data.total} searchLabel={t("setup.grace.groups.search")} />
      {data.rows.length === 0 ? (
        <EmptyState icon={Users}>{filters.search ? t("setup.grace.groups.filtered") : t("setup.grace.groups.empty")}</EmptyState>
      ) : (
        <DataList rows={data.rows} rowKey={(row) => row.id} caption={t("setup.grace.views.groups")} columns={columns} actions={actions} />
      )}
      <Pagination page={filters.page} totalPages={data.totalPages} hrefForPage={list.hrefForPage} />
      <GroupDialog
        open={adding}
        group={null}
        workforce={filters.workforce}
        onClose={() => setAdding(false)}
        onSaved={(id, message) => {
          setAdding(false);
          toast.success(message || t("setup.grace.groups.added"));
          if (id) router.push(groupHref(base, id, filters.workforce));
        }}
      />
      <GraceDialog target={target} workforce={filters.workforce} onClose={() => setTarget(null)} />
    </Section>
  );
}

/* Check one person ----------------------------------------------------------------------------- */

function CheckGrace({ list: data, filters }: { list: Extract<GraceList, { kind: "check" }>; filters: GraceFilters }) {
  const { t } = useI18n();
  const sentence = useGraceSentence();
  const list = useListUrl({ workforce: filters.workforce === "supervisor" ? "supervisor" : "", view: "check", person: filters.person });
  const [person, setPerson] = useState(filters.person);
  const preview = data.preview;
  const source = (value: GracePreview) =>
    value.source === "GROUP"
      ? t("setup.grace.check.sources.GROUP", { name: value.groupName || value.sourceName })
      : value.source === "SITE"
        ? t("setup.grace.check.sources.SITE", { name: value.siteName || value.sourceName })
        : t(`setup.grace.check.sources.${value.source}`);
  return (
    <Section id="grace-check" title={t("setup.grace.views.check")} description={t("setup.grace.check.description")}>
      {data.people === null ? (
        <Notice kind="error">{t("setup.grace.check.peopleFailed")}</Notice>
      ) : (
        <form
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (person) list.go({ person });
          }}
        >
          <Select label={t("setup.grace.check.person")} value={person} onChange={(event) => setPerson(event.target.value)} placeholder={t("setup.grace.check.choose")} options={data.people} className="sm:max-w-md" />
          <Button type="submit" icon={SearchCheck} busy={list.pending}>
            {t("setup.grace.check.submit")}
          </Button>
        </form>
      )}
      {data.failed ? <Notice kind="error">{data.failed}</Notice> : null}
      {preview ? (
        <div className="flex flex-col gap-4 rounded-card border border-outline p-5" aria-live="polite">
          <h3 className="text-heading font-semibold text-fg">{t("setup.grace.check.result", { name: preview.personName })}</h3>
          <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(["late", "early"] as const).map((key) => (
              <div key={key} className="flex flex-col gap-1">
                <dt className="text-label font-medium text-fg-muted">{t(`setup.grace.${key}.label`)}</dt>
                <dd className="text-body text-fg">{sentence(key, preview[key])}</dd>
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <dt className="text-label font-medium text-fg-muted">{t("setup.grace.check.source")}</dt>
              <dd className="text-body font-semibold text-fg">{source(preview)}</dd>
            </div>
          </dl>
          <p className="text-body text-fg-muted">
            {t(`setup.grace.check.siteFrom.${preview.siteSource}`, { site: preview.siteName })} {preview.groupName ? t("setup.grace.check.group", { group: preview.groupName }) : t("setup.grace.check.noGroup")}
          </p>
        </div>
      ) : null}
    </Section>
  );
}

/* One group ------------------------------------------------------------------------------------ */

export function GraceGroupView({
  group,
  workforce,
  back,
  choices,
  canEdit,
  missing,
}: {
  group: (GraceGroup & { members: GroupMember[] }) | null;
  workforce: Workforce;
  back: string;
  choices: (Option & { group: string })[] | null;
  canEdit: boolean;
  missing?: string;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const text = useGraceText();
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [adding, setAdding] = useState(false);
  const [removingMember, setRemovingMember] = useState<GroupMember | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const removal = useRemoveGrace();
  const backLink = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {t("setup.grace.groups.back")}
    </AreaLink>
  );
  if (!group) {
    return (
      <div className="flex flex-col gap-6">
        <div>{backLink}</div>
        <EmptyState icon={Users}>{missing ?? t("setup.grace.groups.notFound")}</EmptyState>
      </div>
    );
  }
  const run = (work: () => Promise<ActionResult>, after: () => void) =>
    startBusy(async () => {
      setProblem(null);
      const result = await work();
      after();
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("time.common.saved"));
    });
  const members: DataColumn<GroupMember>[] = [
    { key: "name", header: t("time.common.person"), primary: true, cell: (row) => <bdi>{row.name}</bdi> },
    { key: "number", header: t("setup.grace.groups.number"), cell: (row) => (row.number ? <bdi dir="ltr" className="whitespace-nowrap">{row.number}</bdi> : t("time.common.notSet")) },
    { key: "email", header: t("time.common.email"), cell: (row) => (row.email ? <bdi dir="ltr" className="break-all">{row.email}</bdi> : t("time.common.notSet")) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <div>{backLink}</div>
      <Section id="group-details" title={group.name} description={group.description ? <bdi>{group.description}</bdi> : t("setup.grace.groups.noDescription")}>
        <p className="text-body text-fg">
          {t(`setup.grace.views.people.${workforce}`)} · {t("setup.grace.groups.members", { count: group.memberCount })}
        </p>
        {canEdit ? (
          <ButtonRow>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              {t("setup.grace.groups.edit")}
            </Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)}>
              {t("setup.grace.groups.delete")}
            </Button>
          </ButtonRow>
        ) : null}
        <FormProblem problem={problem} />
      </Section>
      <Section id="group-grace" title={t("setup.grace.groups.rule")}>
        <p className="text-body text-fg">{group.rule ? text(group.rule) : t("setup.grace.groups.ruleNone")}</p>
        {canEdit ? (
          <ButtonRow>
            <Button variant="secondary" icon={Pencil} onClick={() => setTarget({ scope: "GROUP", targetId: group.id, name: group.name, grace: group.rule ?? { late: 15, early: 15 } })}>
              {group.rule ? t("setup.grace.change") : t("setup.grace.set")}
            </Button>
            {group.rule ? (
              <Button variant="ghost" icon={Undo2} onClick={() => removal.ask({ id: group.rule!.id, name: group.name, next: "group" })}>
                {t("setup.grace.groups.ruleRemove")}
              </Button>
            ) : null}
          </ButtonRow>
        ) : null}
        <FormProblem problem={removal.problem} />
      </Section>
      <Section id="group-members" title={t("setup.grace.groups.membersTitle")} description={t("setup.grace.groups.membersHelp")}>
        {canEdit ? (
          <ButtonRow>
            <Button variant="secondary" icon={UserPlus} onClick={() => setAdding(true)}>
              {t("setup.grace.groups.addMember")}
            </Button>
          </ButtonRow>
        ) : null}
        {group.members.length === 0 ? (
          <EmptyState icon={Users}>{t("setup.grace.groups.noMembers")}</EmptyState>
        ) : (
          <DataList
            rows={group.members}
            rowKey={(row) => row.id}
            caption={t("setup.grace.groups.membersTitle")}
            columns={members}
            actions={
              canEdit
                ? [{ label: t("setup.grace.groups.removeMember"), icon: UserMinus, variant: "ghost", accessibleLabel: (row) => t("setup.grace.groups.removeMemberLabel", { name: row.name }), onClick: setRemovingMember }]
                : []
            }
          />
        )}
      </Section>
      <GroupDialog
        open={editing}
        group={group}
        workforce={workforce}
        onClose={() => setEditing(false)}
        onSaved={(_, message) => {
          setEditing(false);
          toast.success(message || t("setup.grace.groups.saved"));
        }}
      />
      <GraceDialog target={target} workforce={workforce} onClose={() => setTarget(null)} />
      {removal.dialog}
      <FormDialog open={adding} title={t("setup.grace.groups.addMemberTitle", { group: group.name })} onClose={() => setAdding(false)}>
        {adding ? <AddMemberForm groupId={group.id} choices={choices} onDone={() => setAdding(false)} /> : null}
      </FormDialog>
      <ConfirmDialog
        open={removingMember !== null}
        title={removingMember ? t("setup.grace.groups.removeMemberTitle", { name: removingMember.name, group: group.name }) : ""}
        message={removingMember ? t("setup.grace.groups.removeMemberMessage", { name: removingMember.name }) : ""}
        confirmLabel={t("setup.grace.groups.removeMemberConfirm")}
        cancelLabel={t("setup.grace.keep")}
        busy={busy}
        onConfirm={() => run(() => removeGroupMember({ id: group.id, personId: removingMember?.id }), () => setRemovingMember(null))}
        onCancel={() => setRemovingMember(null)}
      />
      {group.memberCount > 0 ? (
        <TypedConfirmDialog
          open={deleting}
          title={t("setup.grace.groups.deleteTitle", { name: group.name })}
          message={t("setup.grace.groups.deleteMessageMembers", { count: group.memberCount })}
          name={group.name}
          typeLabel={t("setup.grace.groups.typeName")}
          mismatch={t("setup.grace.groups.mismatch")}
          confirmLabel={t("setup.grace.groups.delete")}
          cancelLabel={t("setup.grace.groups.keep")}
          busy={busy}
          onConfirm={() => run(() => deleteGroup({ id: group.id }), () => router.push(back))}
          onCancel={() => setDeleting(false)}
        />
      ) : (
        <ConfirmDialog
          open={deleting}
          title={t("setup.grace.groups.deleteTitle", { name: group.name })}
          message={t("setup.grace.groups.deleteMessage")}
          confirmLabel={t("setup.grace.groups.delete")}
          cancelLabel={t("setup.grace.groups.keep")}
          busy={busy}
          onConfirm={() => run(() => deleteGroup({ id: group.id }), () => router.push(back))}
          onCancel={() => setDeleting(false)}
        />
      )}
    </div>
  );
}

function AddMemberForm({ groupId, choices, onDone }: { groupId: string; choices: (Option & { group: string })[] | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(memberSchema);
  if (choices === null) return <Notice kind="error">{t("setup.grace.groups.peopleFailed")}</Notice>;
  if (choices.length === 0) return <p className="text-body text-fg-muted">{t("setup.grace.groups.noneLeft")}</p>;
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => addGroupMember({ id: groupId, personId: values.personId }),
        (result) => {
          toast.success(result.message ?? t("setup.grace.groups.memberAdded"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <Select
        name="personId"
        label={t("setup.grace.groups.person")}
        defaultValue=""
        placeholder={t("setup.grace.groups.choosePerson")}
        options={choices.map((choice) => ({ value: choice.value, label: choice.group ? t("setup.grace.groups.inGroup", { name: choice.label, group: choice.group }) : choice.label }))}
        error={form.fieldError("personId")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("setup.grace.groups.addMemberSave")} busy={form.pending} />
    </form>
  );
}
