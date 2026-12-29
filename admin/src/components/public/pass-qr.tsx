"use client";

import { Download } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { QrPicture } from "@/lib/people/qr";

const PNG_SIZE = 1024;

/** Saves the QR as a PNG, drawn from the server's path (no text or scripts inside). */
async function savePng(picture: QrPicture, fileName: string): Promise<boolean> {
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

/**
 * The pass's QR code, large enough for the gate's scanner, and a button that saves it. The
 * picture is drawn on the server from the full pass link (`server/ops/visitor-pass.ts`).
 */
export function PassQr({ picture, label, fileName }: { picture: QrPicture; label: string; fileName: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${picture.size} ${picture.size}`}
        shapeRendering="crispEdges"
        className="aspect-square w-full max-w-[18rem] rounded-control border border-outline"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width={picture.size} height={picture.size} fill="#ffffff" />
        <path d={picture.path} fill="#000000" />
      </svg>
      <Button
        variant="secondary"
        size="md"
        icon={Download}
        busy={busy}
        className="w-full sm:w-auto"
        onClick={async () => {
          setBusy(true);
          const saved = await savePng(picture, fileName);
          setBusy(false);
          if (saved) toast.success(t("ops.visitors.qrSaved"));
          else toast.error(t("ops.visitors.qrSaveFailed"));
        }}
      >
        {t("ops.visitors.qrDownload")}
      </Button>
    </div>
  );
}
