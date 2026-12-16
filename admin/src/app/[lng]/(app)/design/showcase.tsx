"use client";

import {
  ArrowLeft,
  AtSign,
  Building2,
  Check,
  FolderOpen,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { z } from "zod";

import {
  Button,
  ButtonRow,
  Checkbox,
  Chip,
  ConfirmDialog,
  DataList,
  DateField,
  EmptyState,
  ErrorState,
  FilterBar,
  IconButton,
  LoadingState,
  Pagination,
  PasswordField,
  RadioGroup,
  SearchField,
  Section,
  Select,
  StatusBadge,
  Switch,
  TextArea,
  TextField,
  useToast,
  type DataColumn,
  type StatusTone,
} from "@/components/ui";
import { ChangeUserPasswordDialog } from "@/components/account/ChangeUserPasswordDialog";
import { CodeInput } from "@/components/account/code-input";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { useFormCheck } from "@/lib/form-check";

/* ------------------------------------------------------------------------------------------ */

/** The values match globals.css; the page shows the one for the current colour scheme. */
const swatches: { name: string; className: string; light: string; dark: string }[] = [
  { name: "brand", className: "bg-brand", light: "#3D3D3D", dark: "#D3D3D3" },
  { name: "fg", className: "bg-fg", light: "#161616", dark: "#FFFFFF" },
  { name: "fg-muted", className: "bg-fg-muted", light: "#5C5C5C", dark: "#B8B8B8" },
  { name: "bg", className: "bg-bg", light: "#F3F3F3", dark: "#131313" },
  { name: "surface", className: "bg-surface", light: "#FFFFFF", dark: "#1E1E1E" },
  { name: "outline", className: "bg-outline", light: "#E6E7EA", dark: "#3A3A3A" },
  { name: "outline-strong", className: "bg-outline-strong", light: "#5C5C5C", dark: "#8A8A8A" },
  { name: "danger", className: "bg-danger", light: "#D60032", dark: "#FF5C7A" },
  { name: "danger-fg", className: "bg-danger-fg", light: "#A30026", dark: "#FF5C7A" },
  { name: "success", className: "bg-success", light: "#00AA73", dark: "#2FD39B" },
  { name: "pending", className: "bg-pending", light: "#F5AF19", dark: "#F7BD45" },
  { name: "progress", className: "bg-progress", light: "#FF6B00", dark: "#FF8A3D" },
  { name: "info", className: "bg-info", light: "#32ADE6", dark: "#5CC0EE" },
];

type Company = {
  id: string;
  nameKey: MessageKey;
  packageId: "basic" | "standard" | "premium";
  status: "active" | "pending" | "suspended" | "inProgress";
  users: number;
  joined: string;
  newThisMonth: boolean;
};

const companies: Company[] = [
  {
    id: "noor",
    nameKey: "design.table.companies.noor",
    packageId: "premium",
    status: "active",
    users: 24,
    joined: "2026-03-14",
    newThisMonth: false,
  },
  {
    id: "gulf",
    nameKey: "design.table.companies.gulf",
    packageId: "standard",
    status: "pending",
    users: 0,
    joined: "2026-12-02",
    newThisMonth: true,
  },
  {
    id: "shield",
    nameKey: "design.table.companies.shield",
    packageId: "basic",
    status: "suspended",
    users: 9,
    joined: "2025-11-20",
    newThisMonth: false,
  },
  {
    id: "eagle",
    nameKey: "design.table.companies.eagle",
    packageId: "standard",
    status: "inProgress",
    users: 131,
    joined: "2026-12-05",
    newThisMonth: true,
  },
];

const statusTone: Record<Company["status"], StatusTone> = {
  active: "success",
  pending: "pending",
  suspended: "danger",
  inProgress: "progress",
};

const demoSchema = z.object({
  companyName: z.string().trim().min(1, { error: "design.formCheck.errors.companyName" }),
  companyEmail: z.email({ error: "design.formCheck.errors.email" }),
  package: z.string().min(1, { error: "design.formCheck.errors.package" }),
  terms: z.literal(true, { error: "design.formCheck.errors.terms" }),
});

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-label font-semibold text-fg-muted">{title}</h3>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function DesignShowcase() {
  const { t, formatDate, formatNumber } = useI18n();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [fieldSearch, setFieldSearch] = useState("Noor");
  const [statusFilter, setStatusFilter] = useState("");
  const [packageFilter, setPackageFilter] = useState("");
  const [needsAction, setNeedsAction] = useState(false);
  const [newThisMonth, setNewThisMonth] = useState(false);
  const [page, setPage] = useState(2);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [billing, setBilling] = useState("monthly");

  const form = useFormCheck(demoSchema);
  const errorText = (name: string) => {
    const key = form.error(name);
    return key ? t(key) : undefined;
  };

  const packageOptions = [
    { value: "basic", label: t("design.fields.packages.basic") },
    { value: "standard", label: t("design.fields.packages.standard") },
    { value: "premium", label: t("design.fields.packages.premium") },
  ];
  const statusOptions = (["active", "pending", "inProgress", "suspended"] as const).map((value) => ({
    value,
    label: t(`status.${value}`),
  }));

  const filtered = useMemo(
    () =>
      companies.filter((company) => {
        const name = t(company.nameKey).toLocaleLowerCase();
        if (search && !name.includes(search.trim().toLocaleLowerCase())) return false;
        if (statusFilter && company.status !== statusFilter) return false;
        if (packageFilter && company.packageId !== packageFilter) return false;
        if (needsAction && !(company.status === "pending" || company.status === "suspended")) return false;
        if (newThisMonth && !company.newThisMonth) return false;
        return true;
      }),
    [search, statusFilter, packageFilter, needsAction, newThisMonth, t],
  );
  const filtersActive = Boolean(search || statusFilter || packageFilter || needsAction || newThisMonth);

  const columns: DataColumn<Company>[] = [
    { key: "name", header: t("design.table.company"), primary: true, cell: (row) => t(row.nameKey) },
    { key: "package", header: t("design.table.package"), cell: (row) => t(`design.fields.packages.${row.packageId}`) },
    {
      key: "status",
      header: t("design.table.status"),
      cell: (row) => <StatusBadge tone={statusTone[row.status]}>{t(`status.${row.status}`)}</StatusBadge>,
    },
    {
      key: "users",
      header: t("design.table.users"),
      align: "end",
      nowrap: true,
      cell: (row) => (row.users > 0 ? formatNumber(row.users) : t("design.table.emptyDash")),
    },
    {
      key: "joined",
      header: t("design.table.joined"),
      nowrap: true,
      cell: (row) => formatDate(row.joined, { day: "numeric", month: "short", year: "numeric" }),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Colours ------------------------------------------------------------------------- */}
      <Section id="colours" title={t("design.sections.colours")}>
        <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {swatches.map((swatch) => (
            <li key={swatch.name} className="flex items-center gap-3 rounded-control border border-outline p-2">
              <span
                aria-hidden="true"
                className={`size-12 flex-none rounded-control border border-outline ${swatch.className}`}
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-label font-semibold text-fg">{swatch.name}</span>
                <span className="text-caption text-fg-muted" dir="ltr">
                  <span className="dark:hidden">{swatch.light}</span>
                  <span className="hidden dark:inline">{swatch.dark}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {/* Type ---------------------------------------------------------------------------- */}
      <Section id="type" title={t("design.sections.type")}>
        <div className="flex flex-col gap-3">
          <p className="text-title font-bold">{t("design.type.title")}</p>
          <p className="text-heading font-semibold">{t("design.type.heading")}</p>
          <p className="text-body">{t("design.type.body")}</p>
          <p className="text-label font-medium">{t("design.type.label")}</p>
          <p className="text-caption text-fg-muted">{t("design.type.caption")}</p>
        </div>
      </Section>

      {/* Buttons ------------------------------------------------------------------------- */}
      <Section id="buttons" title={t("design.sections.buttons")}>
        <Group title={t("design.sizes.large")}>
          <div className="flex flex-wrap gap-3">
            <Button icon={Plus}>{t("design.buttons.addCompany")}</Button>
            <Button variant="secondary" icon={Pencil}>
              {t("design.buttons.edit")}
            </Button>
            <Button variant="danger" icon={Trash2}>
              {t("design.buttons.delete")}
            </Button>
            <Button variant="ghost">{t("design.buttons.readMore")}</Button>
          </div>
        </Group>
        <Group title={t("design.sizes.medium")}>
          <div className="flex flex-wrap gap-3">
            <Button size="md" icon={Check}>
              {t("design.buttons.approve")}
            </Button>
            <Button size="md" variant="secondary" icon={FolderOpen}>
              {t("common.open")}
            </Button>
            <Button size="md" variant="danger" icon={X}>
              {t("design.buttons.reject")}
            </Button>
            <Button size="md" variant="ghost">
              {t("design.buttons.readMore")}
            </Button>
          </div>
        </Group>
        <Group title={`${t("design.states.busy")} · ${t("design.states.disabled")}`}>
          <div className="flex flex-wrap gap-3">
            <Button icon={Save} busy>
              {t("design.buttons.saving")}
            </Button>
            <Button variant="secondary" size="md" busy>
              {t("design.buttons.saving")}
            </Button>
            <Button disabled>{t("design.buttons.unavailable")}</Button>
            <Button variant="secondary" disabled>
              {t("design.buttons.unavailable")}
            </Button>
            <Button variant="danger" size="md" disabled>
              {t("design.buttons.delete")}
            </Button>
          </div>
        </Group>
        <Group title={t("design.states.iconOnly")}>
          <div className="flex flex-wrap gap-3">
            <IconButton icon={X} label={t("common.close")} variant="secondary" />
            <IconButton icon={ArrowLeft} label={t("design.buttons.back")} variant="secondary" flipInRtl />
            <IconButton icon={X} label={t("common.close")} size="lg" />
          </div>
        </Group>
        <p className="text-caption text-fg-muted">{t("design.states.capitalised")}</p>
      </Section>

      {/* Button rows --------------------------------------------------------------------- */}
      <Section id="button-rows" title={t("design.sections.buttonRows")}>
        <Group title={t("design.rows.fits")}>
          <ButtonRow>
            <Button size="md" icon={Check}>
              {t("design.buttons.approve")}
            </Button>
            <Button size="md" variant="danger" icon={X}>
              {t("design.buttons.reject")}
            </Button>
          </ButtonRow>
        </Group>
        <Group title={t("design.rows.stacks")}>
          <div className="max-w-sm rounded-control border-2 border-dashed border-outline p-3">
            <ButtonRow>
              <Button size="md">{t("design.rows.sendAgain")}</Button>
              <Button size="md" variant="secondary">
                {t("design.rows.keepActive")}
              </Button>
              <Button size="md" variant="ghost">
                {t("common.cancel")}
              </Button>
            </ButtonRow>
          </div>
        </Group>
        <Group title={t("design.rows.dialog")}>
          <div className="max-w-[30rem]">
            <ButtonRow stack="always">
              <Button variant="secondary">{t("design.confirm.cancel")}</Button>
              <Button variant="danger">{t("design.confirm.confirm")}</Button>
            </ButtonRow>
          </div>
        </Group>
      </Section>

      {/* Fields -------------------------------------------------------------------------- */}
      <Section id="fields" title={t("design.sections.fields")}>
        <div className="flex max-w-form flex-col gap-6">
          <TextField
            label={t("design.fields.companyName")}
            help={t("design.fields.companyNameHelp")}
            defaultValue="Al Noor Security"
          />
          <TextField label={t("design.fields.companyName")} error={t("design.fields.companyNameError")} />
          <TextField
            label={t("design.fields.phone")}
            help={t("design.fields.phoneHelp")}
            type="tel"
            dir="ltr"
            optional
          />
          <PasswordField label={t("auth.password")} defaultValue="example-only" />
          <TextArea label={t("design.fields.notes")} help={t("design.fields.notesHelp")} optional />
          <Select
            label={t("design.fields.package")}
            help={t("design.fields.packageHelp")}
            placeholder={t("design.fields.chooseOne")}
            options={packageOptions}
            defaultValue=""
          />
          <DateField label={t("design.fields.startDate")} defaultValue="2026-12-09" />
          <TextField
            label={t("design.fields.code")}
            help={t("design.fields.codeHelp")}
            defaultValue="MHM-0042"
            disabled
          />
          <SearchField
            label={t("design.fields.search")}
            placeholder={t("design.fields.searchPlaceholder")}
            value={fieldSearch}
            onValueChange={setFieldSearch}
          />
          <Checkbox label={t("design.fields.welcome")} help={t("design.fields.welcomeHelp")} defaultChecked />
          <Checkbox label={t("design.fields.terms")} error={t("design.formCheck.errors.terms")} />
          <Switch label={t("design.fields.notify")} defaultChecked />
          <Switch label={t("design.fields.welcome")} />
          <RadioGroup
            name="billing"
            legend={t("design.fields.billing")}
            value={billing}
            onValueChange={setBilling}
            options={[
              { value: "monthly", label: t("design.fields.monthly") },
              { value: "yearly", label: t("design.fields.yearly") },
            ]}
          />
        </div>
      </Section>

      {/* FormCheck ----------------------------------------------------------------------- */}
      <Section id="form-check" title={t("design.sections.formCheck")} description={t("design.formCheck.intro")}>
        <form
          noValidate
          className="flex max-w-form flex-col gap-6"
          onChange={form.handleChange}
          onSubmit={form.handleSubmit(() => toast.success(t("design.formCheck.saved")))}
        >
          <TextField name="companyName" label={t("design.fields.companyName")} error={errorText("companyName")} />
          <TextField
            name="companyEmail"
            type="email"
            dir="ltr"
            label={t("design.fields.email")}
            error={errorText("companyEmail")}
          />
          <Select
            name="package"
            label={t("design.fields.package")}
            placeholder={t("design.fields.chooseOne")}
            options={packageOptions}
            defaultValue=""
            error={errorText("package")}
          />
          <Checkbox name="terms" label={t("design.fields.terms")} error={errorText("terms")} />
          <ButtonRow>
            <Button type="submit" icon={Save}>
              {t("common.save")}
            </Button>
            <Button type="reset" variant="secondary">
              {t("common.cancel")}
            </Button>
          </ButtonRow>
        </form>
      </Section>

      {/* Feedback ------------------------------------------------------------------------ */}
      <Section id="feedback" title={t("design.sections.feedback")}>
        <ButtonRow>
          <Button size="md" variant="secondary" icon={Check} onClick={() => toast.success(t("design.toast.success"))}>
            {t("design.toast.showSuccess")}
          </Button>
          <Button size="md" variant="secondary" icon={X} onClick={() => toast.error(t("design.toast.error"))}>
            {t("design.toast.showError")}
          </Button>
          <Button size="md" variant="danger" icon={Trash2} onClick={() => setConfirmOpen(true)}>
            {t("design.confirm.open")}
          </Button>
        </ButtonRow>
        <ConfirmDialog
          open={confirmOpen}
          title={t("design.confirm.title")}
          message={t("design.confirm.message")}
          confirmLabel={t("design.confirm.confirm")}
          cancelLabel={t("design.confirm.cancel")}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            toast.success(t("design.confirm.done"));
          }}
        />
      </Section>

      {/* States -------------------------------------------------------------------------- */}
      <Section id="states" title={t("design.sections.states")}>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <EmptyState
            icon={Building2}
            action={
              <Button icon={Plus} size="lg">
                {t("design.empty.action")}
              </Button>
            }
          >
            {t("design.empty.text")}
          </EmptyState>
          <ErrorState
            retrying={retrying}
            onRetry={() => {
              setRetrying(true);
              window.setTimeout(() => setRetrying(false), 1500);
            }}
          >
            {t("design.errorState.text")}
          </ErrorState>
          <LoadingState />
          <LoadingState variant="skeleton" rows={3} />
        </div>
      </Section>

      {/* Data ---------------------------------------------------------------------------- */}
      <Section id="data" title={t("design.sections.data")}>
        <FilterBar
          label={t("design.sections.filters")}
          active={filtersActive}
          summary={t("design.filters.results", { count: filtered.length })}
          onClear={() => {
            setSearch("");
            setStatusFilter("");
            setPackageFilter("");
            setNeedsAction(false);
            setNewThisMonth(false);
          }}
          chips={
            <>
              <Chip selected={needsAction} onClick={() => setNeedsAction((value) => !value)}>
                {t("design.filters.needsAction")}
              </Chip>
              <Chip selected={newThisMonth} onClick={() => setNewThisMonth((value) => !value)}>
                {t("design.filters.newThisMonth")}
              </Chip>
            </>
          }
        >
          <SearchField
            label={t("common.search")}
            placeholder={t("design.fields.searchPlaceholder")}
            value={search}
            onValueChange={setSearch}
          />
          <Select
            label={t("design.filters.status")}
            options={statusOptions}
            placeholder={t("common.all")}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          />
          <Select
            label={t("design.filters.package")}
            options={packageOptions}
            placeholder={t("common.all")}
            value={packageFilter}
            onChange={(event) => setPackageFilter(event.target.value)}
          />
        </FilterBar>

        {filtered.length > 0 ? (
          <DataList
            caption={t("design.table.caption")}
            rows={filtered}
            columns={columns}
            rowKey={(row) => row.id}
            actions={[
              {
                label: t("common.open"),
                icon: FolderOpen,
                accessibleLabel: (row) => `${t("common.open")} ${t(row.nameKey)}`,
                onClick: (row) => toast.info(t(row.nameKey)),
              },
              {
                label: t("common.edit"),
                icon: Pencil,
                accessibleLabel: (row) => `${t("common.edit")} ${t(row.nameKey)}`,
                onClick: (row) => toast.info(t(row.nameKey)),
              },
            ]}
          />
        ) : (
          <EmptyState icon={Building2}>{t("design.filters.results", { count: 0 })}</EmptyState>
        )}

        <Pagination page={page} totalPages={10} onPageChange={setPage} />
      </Section>

      {/* Account tools ------------------------------------------------------------------- */}
      <Section id="account" title={t("design.sections.account")}>
        <AccountTools />
      </Section>

      {/* Badges -------------------------------------------------------------------------- */}
      <Section id="badges" title={t("design.sections.badges")}>
        <div className="flex flex-wrap gap-3">
          <StatusBadge tone="success">{t("status.active")}</StatusBadge>
          <StatusBadge tone="pending">{t("status.pending")}</StatusBadge>
          <StatusBadge tone="progress">{t("status.inProgress")}</StatusBadge>
          <StatusBadge tone="danger">{t("status.suspended")}</StatusBadge>
          <StatusBadge tone="info">{t("status.new")}</StatusBadge>
          <StatusBadge tone="neutral">{t("status.closed")}</StatusBadge>
        </div>
      </Section>
    </div>
  );
}

/** The shared account pieces later screens reuse: the password checklist, the code box and the
 * "change this person's password" dialog (it calls the real Server Actions). */
function AccountTools() {
  const { t } = useI18n();
  const [password, setPassword] = useState("Maham2024");
  const [method, setMethod] = useState("email");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-8">
      <Group title={t("design.account.choice")}>
        <SegmentedChoice
          name="design-method"
          legend={t("auth.signInWith")}
          value={method}
          onValueChange={setMethod}
          options={[
            { value: "email", label: t("auth.useEmail"), icon: AtSign },
            { value: "mobile", label: t("auth.useMobile"), icon: Smartphone },
          ]}
          className="max-w-form"
        />
      </Group>
      <Group title={t("design.account.passwordCheck")}>
        <div className="flex max-w-form flex-col gap-3">
          <TextField
            label={t("password.new")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            dir="ltr"
          />
          <PasswordChecklist value={password} />
        </div>
      </Group>
      <Group title={t("design.account.code")}>
        <CodeInput length={6} label={t("auth.code.label")} help={t("auth.code.help")} />
      </Group>
      <Group title={t("design.account.userPassword")}>
        <div className="flex [&>*]:w-full sm:[&>*]:w-auto">
          <Button variant="secondary" size="md" icon={KeyRound} onClick={() => setOpen(true)}>
            {t("design.account.userPasswordButton")}
          </Button>
        </div>
        <ChangeUserPasswordDialog
          userId="64b7f0c2a1d3e4f5a6b7c8d9"
          userName={t("design.account.sampleName")}
          open={open}
          onClose={() => setOpen(false)}
        />
      </Group>
    </div>
  );
}
