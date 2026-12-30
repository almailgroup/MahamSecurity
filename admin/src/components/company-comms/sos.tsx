"use client";

import { MapPin, ShieldCheck, Siren } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { FormDialog } from "@/components/companies/form-dialog";
import { PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ExportButtons } from "@/components/comms/export-buttons";
import { useFreshOnReturn } from "@/components/realtime/fresh-on-return";
import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { DateRange } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { EmptyState } from "@/components/ui/empty-state";
import { TextArea } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { checkValues } from "@/lib/form-check";
import { SOS_MESSAGE_MAX, sosSendSchema, type SosListFilters } from "@/lib/company-comms/sos";
import { readSosEvent, senderRoleKey, type Sos } from "@/lib/sos/alerts";
import { formatDayTime } from "@/lib/time/format";
import { goToSignIn } from "@/lib/use-server-form";
import { sendSos } from "@/server/actions/company-sos";
import { exportSos } from "@/server/actions/sos";
import { SenderRole } from "@/app/[lng]/(app)/sos/sender-role";

/**
 * SOS alerts as large cards, newest first: the site and the person's name big, when, the message
 * and one Open button. New alerts and replies read the list again by themselves.
 */
export function SosCards({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  canExport,
}: {
  rows: Sos[];
  total: number;
  totalPages: number;
  filters: SosListFilters;
  base: string;
  zone: string;
  canExport: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  useFreshOnReturn(rows);
  const list = useListUrl({ from: filters.from, to: filters.to, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.from || filters.to);
  useRealtimeEvent("sosAlert", (payload) => {
    if (readSosEvent(payload)) router.refresh();
  });

  return (
    <div className="flex flex-col gap-6">
      <FilterBar label={t("companyComms.filters.label")} active={filtered} onClear={() => list.go({ from: "", to: "" })} summary={list.pending ? t("common.loading") : t("companyComms.sos.results", { count: total })}>
        <DateRange from={String(list.shown.from)} to={String(list.shown.to)} onChange={(change) => list.go(change)} fromLabel={t("companyComms.filters.from")} toLabel={t("companyComms.filters.to")} />
        <PageSizeSelect label={t("companyComms.filters.pageSize")} value={Number(list.shown.limit)} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {canExport && total > 0 ? <ExportButtons onExport={(format) => exportSos({ format, filters: { start: filters.from, end: filters.to } })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => list.go({ from: "", to: "" })}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("companyComms.sos.filtered") : t("companyComms.sos.empty")}
        </EmptyState>
      ) : (
        <ol aria-busy={list.pending || undefined} className={list.pending ? "flex flex-col gap-4 opacity-70" : "flex flex-col gap-4"}>
          {rows.map((sos) => {
            const name = sos.sender.name || t("sos.unknownPerson");
            return (
              <li key={sos.id} className="flex flex-col gap-4 rounded-card border-2 border-danger/40 border-s-8 border-s-danger bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="flex items-center gap-2 text-title font-bold break-words text-fg">
                    <Siren aria-hidden="true" className="size-7 flex-none text-danger-fg" />
                    <bdi>{sos.site || t("companyComms.sos.noSite")}</bdi>
                  </p>
                  <p className="text-heading font-semibold break-words text-fg">
                    <bdi>{name}</bdi>
                  </p>
                  <SenderRole kind={senderRoleKey(sos.sender.userType)} guardType={sos.sender.guardType} roleName={sos.sender.roleName} />
                  <p className="text-body text-fg">{formatDayTime(sos.createdAt, intlLocale, zone)}</p>
                  <p dir="auto" className="text-body break-words text-fg">
                    {sos.message || t("sos.noMessage")}
                  </p>
                  {sos.address ? (
                    <p className="flex items-start gap-2 text-label text-fg-muted">
                      <MapPin aria-hidden="true" className="mt-0.5 size-4 flex-none" />
                      <span dir="auto" className="break-words">
                        {sos.address}
                      </span>
                    </p>
                  ) : null}
                  <p className="text-label text-fg-muted">{t("sos.replyCount", { count: sos.responses.length })}</p>
                </div>
                <AreaLink href={`${base}/${sos.id}`} icon="forward" variant="primary" size="lg" className="flex-none" ariaLabel={`${t("companyComms.sos.open")}: ${name}`}>
                  {t("companyComms.sos.open")}
                </AreaLink>
              </li>
            );
          })}
        </ol>
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

type Place = { latitude: number; longitude: number } | null;

/** Where the browser says the person is (high accuracy, 12 seconds), or null. Nothing leaves the browser but to our server. */
function currentPlace(): Promise<Place> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  });
}

/** Site management's big red Send SOS button: a short form (optional message), then it goes out at once. */
export function SendSosButton({ siteName }: { siteName: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [step, setStep] = useState<"idle" | "locating" | "sending">("idle");
  const [, startSending] = useTransition();

  const send = () => {
    const checked = checkValues(sosSendSchema, { message });
    if (!checked.ok) {
      const key = checked.errors.message;
      setError(key ? t(key) : undefined);
      document.getElementById("sos-message")?.focus();
      return;
    }
    setError(undefined);
    setProblem(null);
    setStep("locating");
    startSending(async () => {
      const place = await currentPlace();
      setStep("sending");
      const result = await sendSos({ message: checked.data.message, ...(place ?? {}) });
      setStep("idle");
      if (result.ok) {
        toast.success(result.message ?? t("companyComms.sos.send.sent"));
        setOpen(false);
        setMessage("");
        router.refresh();
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") setError(Object.values(result.error.fields)[0]);
      else setProblem(result.error);
    });
  };

  return (
    <>
      <Button variant="danger" size="lg" icon={Siren} onClick={() => setOpen(true)} className="w-full sm:w-auto sm:px-10">
        {t("companyComms.sos.send.button")}
      </Button>
      <FormDialog open={open} title={t("companyComms.sos.send.title")} onClose={() => (step === "idle" ? setOpen(false) : undefined)}>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <p className="text-body text-fg">{t("companyComms.sos.send.help", { site: siteName })}</p>
          <TextArea
            id="sos-message"
            name="message"
            label={t("companyComms.sos.send.message")}
            help={t("companyComms.sos.send.messageHelp", { count: message.trim().length, max: SOS_MESSAGE_MAX })}
            optional
            rows={3}
            maxLength={SOS_MESSAGE_MAX + 20}
            value={message}
            error={error}
            onChange={(event) => {
              setMessage(event.target.value);
              setError(undefined);
            }}
          />
          <p className="text-label text-fg-muted">{t("companyComms.sos.send.place")}</p>
          {step !== "idle" ? (
            <p role="status" className="text-body font-semibold text-fg">
              {step === "locating" ? t("companyComms.sos.send.locating") : t("companyComms.sos.send.sending")}
            </p>
          ) : null}
          <FormProblem problem={problem} onRetry={send} retrying={step !== "idle"} />
          <ButtonRow>
            <Button type="button" variant="secondary" size="lg" onClick={() => setOpen(false)} disabled={step !== "idle"}>
              {t("companyComms.common.cancel")}
            </Button>
            <Button type="submit" variant="danger" size="lg" icon={Siren} busy={step !== "idle"}>
              {t("companyComms.sos.send.confirm")}
            </Button>
          </ButtonRow>
        </form>
      </FormDialog>
    </>
  );
}

