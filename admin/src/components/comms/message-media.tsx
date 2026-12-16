"use client";

import { Download, FileText, MapPin } from "lucide-react";
import { useState } from "react";

import { FormDialog } from "@/components/companies/form-dialog";
import { ButtonLink } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { fileNameOf, fileUrl, kindOfKey } from "@/lib/media/files";

export type MediaItem = { key: string; name?: string };

/**
 * A message's files: images open large, video and audio play in place, documents download.
 * Addresses are built from the storage base; anything that is not a plain key is left out.
 */
export function MessageMedia({ items, baseUrl, tone = "theirs" }: { items: MediaItem[]; baseUrl: string; tone?: "mine" | "theirs" }) {
  const { t } = useI18n();
  const [large, setLarge] = useState<{ url: string; name: string } | null>(null);
  const shown = items.flatMap((item) => {
    const url = fileUrl(baseUrl, item.key);
    return url ? [{ ...item, url, kind: kindOfKey(item.key), label: item.name?.trim() || fileNameOf(item.key) }] : [];
  });
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {shown.map((item) => {
        if (item.kind === "image") {
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setLarge({ url: item.url, name: item.label })}
              className="block w-fit overflow-hidden rounded-control border border-outline bg-surface focus-visible:outline-3"
              aria-label={t("comms.media.openImage", { name: item.label })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- files live on the backend's storage */}
              <img src={item.url} alt="" loading="lazy" className="max-h-72 max-w-full object-contain sm:max-w-80" />
            </button>
          );
        }
        if (item.kind === "video") {
          return (
            <video key={item.key} controls preload="metadata" className="max-h-80 w-full max-w-md rounded-control bg-black">
              <source src={item.url} />
              <a href={item.url}>{t("comms.media.download", { name: item.label })}</a>
            </video>
          );
        }
        if (item.kind === "audio") {
          return (
            <div key={item.key} className="flex flex-col gap-1">
              <span className={cn("text-caption", tone === "mine" ? "text-fg" : "text-fg-muted")}>{t("comms.media.voice")}</span>
              {/* The person can read the file name and download it too, so no captions are needed here. */}
              <audio controls preload="metadata" src={item.url} className="w-full max-w-sm" aria-label={t("comms.media.play", { name: item.label })} />
            </div>
          );
        }
        return (
          <ButtonLink
            key={item.key}
            href={item.url}
            variant="secondary"
            size="md"
            icon={item.kind === "pdf" || item.kind === "document" ? FileText : Download}
            target="_blank"
            rel="noopener noreferrer"
            download={item.label}
            className="max-w-full"
          >
            <span dir="auto" className="[overflow-wrap:anywhere]">
              {t("comms.media.download", { name: item.label })}
            </span>
          </ButtonLink>
        );
      })}
      <FormDialog open={large !== null} title={large?.name ?? ""} onClose={() => setLarge(null)}>
        {large ? (
          <div className="flex flex-col gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- files live on the backend's storage */}
            <img src={large.url} alt={large.name} className="max-h-[70dvh] w-full rounded-control object-contain" />
            <ButtonLink href={large.url} variant="secondary" size="md" icon={Download} target="_blank" rel="noopener noreferrer" download={large.name}>
              {t("comms.media.downloadImage")}
            </ButtonLink>
          </div>
        ) : null}
      </FormDialog>
    </div>
  );
}

/** A shared place: links out to Google Maps and OpenStreetMap (no keyed map in the page). */
export function PlaceLinks({ latitude, longitude, label }: { latitude: number; longitude: number; label?: string }) {
  const { t } = useI18n();
  const links = mapLinks(latitude, longitude);
  if (!links) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="inline-flex items-center gap-2 text-label font-semibold text-fg">
        <MapPin aria-hidden="true" className="size-5" />
        {label ?? t("comms.map.place")}
      </span>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={links.google} variant="secondary" size="md" target="_blank" rel="noopener noreferrer">
          {t("comms.map.google")}
        </ButtonLink>
        <ButtonLink href={links.osm} variant="ghost" size="md" target="_blank" rel="noopener noreferrer">
          {t("comms.map.osm")}
        </ButtonLink>
      </div>
    </div>
  );
}

/** Google Maps and OpenStreetMap addresses for a point, or null for impossible coordinates. */
export function mapLinks(latitude: number, longitude: number): { google: string; osm: string } | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) return null;
  const lat = latitude.toFixed(6);
  const lng = longitude.toFixed(6);
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    osm: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`,
  };
}
