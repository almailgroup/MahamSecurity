"use client";

import { Download, Printer, RefreshCw } from "lucide-react";
import { useState } from "react";

import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { formatDay, formatTime } from "@/lib/companies/format";
import type { QrPicture } from "@/lib/people/qr";
import { regenerateMyQr, regenerateSiteQr } from "@/server/actions/people-sites";

const PNG_SIZE = 512;

/** The QR picture as an SVG (drawn from the server's path; no text or scripts inside). */
function QrSvg({ picture, label, className }: { picture: QrPicture; label: string; className?: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${picture.size} ${picture.size}`}
      shapeRendering="crispEdges"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width={picture.size} height={picture.size} fill="#ffffff" />
      <path d={picture.path} fill="#000000" />
    </svg>
  );
}

/** Draws the QR code on a canvas and saves it as a PNG file. */
async function downloadPng(picture: QrPicture, fileName: string): Promise<boolean> {
  try {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${picture.size} ${picture.size}" width="${PNG_SIZE}" height="${PNG_SIZE}" shape-rendering="crispEdges"><rect width="${picture.size}" height="${picture.size}" fill="#ffffff"/><path d="${picture.path}" fill="#000000"/></svg>`;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("image"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = PNG_SIZE;
    canvas.height = PNG_SIZE;
    const context = canvas.getContext("2d");
    if (!context) return false;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, PNG_SIZE, PNG_SIZE);
    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return false;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return true;
  } catch {
    return false;
  }
}

/** Node and the browser put different spaces in "3:00 AM" (U+202F or a plain one): use plain ones so both render the same. */
const plainSpaces = (value: string) => value.replace(/[\u202f\u00a0]/g, " ");

/**
 * The site's check-in QR code (inventory §5.3): print it, save it as a picture, or make a new one
 * (the old code stops working, so that asks first).
 */
export function SiteQr({
  siteId,
  siteName,
  picture: initialPicture,
  generatedAt: initialGeneratedAt,
  canRegenerate,
  own,
  zone,
}: {
  siteId: string;
  siteName: string;
  picture: QrPicture | null;
  generatedAt: string;
  canRegenerate: boolean;
  /** The Site panel's own QR (POST /site/my-qr). */
  own: boolean;
  zone: string;
}) {
  const { t, intlLocale } = useI18n();
  const action = useTeamAction();
  const [picture, setPicture] = useState(initialPicture);
  const [generatedAt, setGeneratedAt] = useState(initialGeneratedAt);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const label = t("companyPeople.qr.pictureLabel", { name: siteName });

  const regenerate = () =>
    action.run(
      "qr",
      () => (own ? regenerateMyQr() : regenerateSiteQr({ id: siteId })),
      (result) => {
        setAsking(false);
        if (result.data.picture) setPicture(result.data.picture);
        if (result.data.generatedAt) setGeneratedAt(result.data.generatedAt);
      },
      () => setAsking(false),
    );

  return (
    <div className="flex flex-col gap-5">
      <style>{`@media print {
  body * { visibility: hidden !important; }
  .site-qr-print, .site-qr-print * { visibility: visible !important; }
  .site-qr-print { position: fixed; inset: 0; display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 24px; background: #fff; }
  .site-qr-print svg { width: 12cm; height: 12cm; }
}`}</style>
      {picture ? (
        <div className="site-qr-print flex flex-col items-center gap-3 self-start rounded-card border border-outline bg-white p-4">
          <QrSvg picture={picture} label={label} className="size-64" />
          <p className="max-w-64 text-center text-body font-semibold break-words text-black">{siteName}</p>
        </div>
      ) : (
        <Notice>{t("companyPeople.qr.none")}</Notice>
      )}
      {generatedAt ? (
        <p className="text-body text-fg-muted">
          {t("companyPeople.qr.made", { day: plainSpaces(formatDay(generatedAt, intlLocale, zone)), time: plainSpaces(formatTime(generatedAt, intlLocale, zone)) })}
        </p>
      ) : null}
      <p className="max-w-prose text-body text-fg-muted">{t("companyPeople.qr.help")}</p>
      <ButtonRow>
        {picture ? (
          <Button size="lg" icon={Printer} onClick={() => window.print()}>
            {t("companyPeople.qr.print")}
          </Button>
        ) : null}
        {picture ? (
          <Button
            variant="secondary"
            size="lg"
            icon={Download}
            onClick={async () => {
              setProblem(null);
              const saved = await downloadPng(picture, `site-qr-code-${siteId}.png`);
              if (!saved) setProblem(t("companyPeople.qr.downloadFailed"));
            }}
          >
            {t("companyPeople.qr.download")}
          </Button>
        ) : null}
        {canRegenerate ? (
          <Button variant="secondary" size="lg" icon={RefreshCw} busy={action.busy === "qr" && !asking} onClick={() => (picture ? setAsking(true) : regenerate())}>
            {picture ? t("companyPeople.qr.regenerate") : t("companyPeople.qr.make")}
          </Button>
        ) : null}
      </ButtonRow>
      {problem ? <Notice kind="error">{problem}</Notice> : null}
      <ConfirmDialog
        open={asking}
        title={t("companyPeople.qr.confirmTitle", { name: siteName })}
        message={t("companyPeople.qr.confirmMessage")}
        confirmLabel={t("companyPeople.qr.regenerate")}
        cancelLabel={t("companyPeople.qr.keep")}
        busy={action.busy === "qr"}
        onCancel={() => setAsking(false)}
        onConfirm={regenerate}
      />
    </div>
  );
}
