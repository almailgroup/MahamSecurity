"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";

import { useI18n } from "@/i18n/client";
import { KUWAIT_CENTER } from "@/lib/people/sites";

type LeafletModule = typeof import("leaflet");
type MapParts = { map: import("leaflet").Map; dot: import("leaflet").CircleMarker; ring: import("leaflet").Circle };

const ZOOM_SITE = 16;
const ZOOM_COUNTRY = 9;

/**
 * The site's place on a map (Leaflet with OpenStreetMap tiles: no key, nothing secret in the
 * browser). It starts on the site, or on Kuwait for a new site. With `onPick`, a click or tap
 * moves the point; the circle shows the radius in metres. The latitude and longitude fields next
 * to the map do the same for keyboard users.
 */
export function SiteMap({
  point,
  radiusMetres,
  onPick,
  className,
}: {
  point: [number, number] | null;
  radiusMetres: number | null;
  onPick?: (latitude: number, longitude: number) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<MapParts | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  // Make the map once; Strict Mode runs this twice, so it is removed on clean-up.
  useEffect(() => {
    let cancelled = false;
    let made: MapParts | null = null;
    void import("leaflet").then((module: LeafletModule) => {
      const L = (module as unknown as { default?: LeafletModule }).default ?? module;
      if (cancelled || !box.current) return;
      const start = point ?? KUWAIT_CENTER;
      const map = L.map(box.current, { center: start, zoom: point ? ZOOM_SITE : ZOOM_COUNTRY, scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const dot = L.circleMarker(start, { radius: 8, color: "#0b5cad", weight: 3, fillColor: "#ffffff", fillOpacity: 1 });
      const ring = L.circle(start, { radius: radiusMetres ?? 0, color: "#0b5cad", weight: 2, fillOpacity: 0.12 });
      if (point) {
        ring.addTo(map);
        dot.addTo(map);
      }
      map.on("click", (event: import("leaflet").LeafletMouseEvent) => {
        if (!pick.current) return;
        const latitude = Math.round(event.latlng.lat * 1e6) / 1e6;
        const longitude = Math.round(event.latlng.lng * 1e6) / 1e6;
        pick.current(latitude, longitude);
      });
      made = { map, dot, ring };
      parts.current = made;
    });
    return () => {
      cancelled = true;
      made?.map.remove();
      parts.current = null;
    };
    // The map is made once; the effect below follows the point and the radius.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const current = parts.current;
    if (!current) return;
    if (!point) {
      current.dot.remove();
      current.ring.remove();
      return;
    }
    current.dot.setLatLng(point);
    current.ring.setLatLng(point);
    current.ring.setRadius(radiusMetres ?? 0);
    if (!current.map.hasLayer(current.ring)) current.ring.addTo(current.map);
    if (!current.map.hasLayer(current.dot)) current.dot.addTo(current.map);
    if (!current.map.getBounds().contains(point)) current.map.setView(point, Math.max(current.map.getZoom(), ZOOM_SITE));
  }, [point, radiusMetres]);

  return (
    <div
      ref={box}
      role="application"
      aria-label={onPick ? t("companyPeople.sites.mapPickLabel") : t("companyPeople.sites.mapLabel")}
      className={className ?? "h-80 w-full overflow-hidden rounded-card border border-outline bg-surface-muted"}
    />
  );
}
