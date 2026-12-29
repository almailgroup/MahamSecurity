import { CircleCheck, CircleX } from "lucide-react";
import type { ReactNode } from "react";

import { LanguageSwitch } from "@/components/shell/language-switch";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { cn } from "@/lib/cn";
import { DEFAULT_ZONE } from "@/lib/companies/dates";
import type { QrPicture } from "@/lib/people/qr";
import { passState, zoneOffset, zonePlace, type PublicPass } from "@/lib/public/visitor-pass";
import { formatDayTime } from "@/lib/time/format";

import { PassQr } from "./pass-qr";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-outline py-3 last:border-b-0">
      <dt className="text-label font-semibold text-fg-muted">{label}</dt>
      <dd className="text-body break-words text-fg">{children}</dd>
    </div>
  );
}

/** The pass's top line and language switch, also used by the "not found" and "failed" pages. */
export async function PassHeading() {
  const { t } = await getI18n();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-heading font-bold text-fg">{t("publicPages.pass.title")}</h1>
      <LanguageSwitch />
    </div>
  );
}

/**
 * The public visitor pass (ops inventory §2.5), phone first: a guard at the gate reads the badge
 * and the name, and scans the QR. No phone number or email (owner question 5). Text people typed
 * is in <bdi>, so an English note reads right in the Arabic page.
 */
export async function VisitorPassView({ pass, qr, now }: { pass: PublicPass; qr: { link: string; picture: QrPicture | null }; now: number }) {
  const { t, intlLocale } = await getI18n();
  const state = passState(pass, now);
  const active = state === "active";
  const time = (value: string) => {
    const text = formatDayTime(value, intlLocale, pass.zone);
    const offset = zoneOffset(pass.zone, Date.parse(value) || now);
    const zone = pass.zone === DEFAULT_ZONE ? t("publicPages.pass.kuwaitTime", { offset }) : t("publicPages.pass.zoneTime", { place: zonePlace(pass.zone), offset });
    return (
      <>
        <span className="whitespace-nowrap">{text}</span> <span className="text-label whitespace-nowrap text-fg-muted">{zone}</span>
      </>
    );
  };
  const purpose = t(`ops.visitors.purposes.${pass.purpose}` as MessageKey);

  return (
    <div className="flex flex-col gap-5">
      <PassHeading />

      <section aria-labelledby="pass-state" className="flex flex-col items-center gap-5 rounded-card border border-outline bg-surface p-5 text-center sm:p-8">
        <div
          id="pass-state"
          data-state={state}
          className={cn(
            "flex w-full flex-col items-center gap-1 rounded-card border-2 px-4 py-4",
            active ? "border-success bg-success/12" : "border-danger bg-danger/10",
          )}
        >
          <p className="flex items-center gap-3 text-title font-bold text-fg">
            {active ? (
              <CircleCheck aria-hidden="true" className="size-9 flex-none text-success" strokeWidth={2.5} />
            ) : (
              <CircleX aria-hidden="true" className="size-9 flex-none text-danger-fg" strokeWidth={2.5} />
            )}
            {active ? t("publicPages.pass.active") : t("publicPages.pass.expired")}
          </p>
          <p className="text-body text-fg">{active ? t("publicPages.pass.activeHelp") : t("publicPages.pass.expiredHelp")}</p>
        </div>

        <p className="text-title font-bold break-words text-fg" data-testid="pass-name">
          <bdi>{pass.name}</bdi>
        </p>

        {qr.picture ? (
          <PassQr picture={qr.picture} label={t("publicPages.pass.qrLabel", { name: pass.name })} fileName={`visitor-pass-${pass.code}.png`} />
        ) : (
          <p className="text-body text-fg-muted">{t("publicPages.pass.qrFailed")}</p>
        )}

        {pass.passNumber ? (
          <p className="flex flex-col items-center gap-1">
            <span className="text-label text-fg-muted">{t("publicPages.pass.number")}</span>
            <span dir="ltr" className="rounded-control bg-surface-muted px-4 py-2 font-mono text-heading font-bold tracking-wide text-fg">
              {pass.passNumber}
            </span>
          </p>
        ) : null}
        {active ? <p className="text-body text-fg-muted">{t("publicPages.pass.showGuard")}</p> : null}
      </section>

      <section aria-labelledby="pass-details" className="rounded-card border border-outline bg-surface px-5 py-4 sm:px-8">
        <h2 id="pass-details" className="pb-1 text-heading font-bold text-fg">
          {t("publicPages.pass.details")}
        </h2>
        <dl>
          {pass.site ? (
            <Row label={t("publicPages.pass.site")}>
              <bdi>{pass.site}</bdi>
            </Row>
          ) : null}
          <Row label={t("publicPages.pass.purpose")}>
            <span className="block">{purpose}</span>
            {pass.reason ? (
              <span className="block text-fg-muted">
                <bdi>{pass.reason}</bdi>
              </span>
            ) : null}
          </Row>
          {pass.checkIn ? <Row label={t("publicPages.pass.from")}>{time(pass.checkIn)}</Row> : null}
          <Row label={t("publicPages.pass.until")}>{pass.checkOut ? time(pass.checkOut) : t("publicPages.pass.untilCheckOut")}</Row>
          {pass.notes ? (
            <Row label={t("publicPages.pass.notes")}>
              <bdi>{pass.notes}</bdi>
            </Row>
          ) : null}
        </dl>
      </section>

      <section aria-labelledby="pass-vehicles" className="rounded-card border border-outline bg-surface px-5 py-4 sm:px-8">
        <h2 id="pass-vehicles" className="pb-3 text-heading font-bold text-fg">
          {t("ops.visitors.vehicles")}
        </h2>
        {pass.vehicles.length === 0 ? (
          <p className="pb-2 text-body text-fg-muted">{t("publicPages.pass.noVehicles")}</p>
        ) : (
          <ul className="grid gap-4 pb-2 sm:grid-cols-2">
            {pass.vehicles.map((vehicle, index) => (
              <li key={`${vehicle.number}-${index}`} className="flex flex-col gap-2 rounded-control border border-outline p-3">
                {vehicle.photo ? (
                  <a href={vehicle.photo} target="_blank" rel="noreferrer noopener" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element -- stored pictures on the file server */}
                    <img
                      src={vehicle.photo}
                      alt={t("ops.visitors.vehiclePhoto", { number: vehicle.number || String(index + 1) })}
                      className="aspect-[4/3] w-full rounded-control border border-outline bg-surface-muted object-contain"
                    />
                  </a>
                ) : null}
                {vehicle.number ? (
                  <p className="flex flex-col">
                    <span className="text-label text-fg-muted">{t("publicPages.pass.vehicleNumber")}</span>
                    <span className="text-body font-bold text-fg">
                      <bdi>{vehicle.number}</bdi>
                    </span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
