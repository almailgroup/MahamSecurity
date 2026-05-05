"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents } from "react-leaflet";
import L from "leaflet";
// @ts-ignore: CSS import without type declarations
import "leaflet/dist/leaflet.css";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";

const DEFAULT_LAT = 22.307158;
const DEFAULT_LNG = 73.181221;

const markerIcon = L.icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
});

type Props = {
    latitude: string | number;
    longitude: string | number;
    onPositionChange: (lat: number, lng: number) => void;
    mapTitle?: string;
    mapHint?: string;
    height?: number;
    /** Visual radius on map (meters); not persisted unless you wire a separate field */
    radiusMeters?: number;
    /** OpenStreetMap Nominatim (free) — area / address search */
    searchPlaceholder?: string;
    searchNoResults?: string;
    searchFailed?: string;
};

function parseCoord(v: string | number, fallback: number): number {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    const n = parseFloat(String(v).trim());
    return Number.isFinite(n) ? n : fallback;
}

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
    useMapEvents({
        click(e) {
            onPick(e.latlng.lat, e.latlng.lng);
        },
    });
    return null;
}

type NominatimHit = { lat: string; lon: string; display_name?: string };

async function nominatimSearch(query: string, signal?: AbortSignal): Promise<NominatimHit[]> {
    const q = query.trim();
    if (!q) return [];
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=8`;
    const res = await fetch(url, {
        signal,
        headers: {
            Accept: "application/json",
            "Accept-Language": "en",
        },
    });
    if (!res.ok) throw new Error("nominatim_http");
    return (await res.json()) as NominatimHit[];
}

const SEARCH_DEBOUNCE_MS = 220;
const SEARCH_MIN_CHARS = 2;

export default function SiteLocationPicker({
    latitude,
    longitude,
    onPositionChange,
    mapTitle,
    mapHint,
    height = 320,
    radiusMeters = 100,
    searchPlaceholder = "Search area, address, or place…",
    searchNoResults = "No location found. Try a different search.",
    searchFailed = "Search failed. Please try again.",
}: Props) {
    const lat = useMemo(() => parseCoord(latitude, DEFAULT_LAT), [latitude]);
    const lng = useMemo(() => parseCoord(longitude, DEFAULT_LNG), [longitude]);

    const mapRef = useRef<L.Map | null>(null);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const inFlightRef = useRef<AbortController | null>(null);
    const searchSessionRef = useRef(0);

    const [searchText, setSearchText] = useState("");
    const searchTextRef = useRef(searchText);
    searchTextRef.current = searchText;
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchMessage, setSearchMessage] = useState<string | null>(null);
    const [searchHits, setSearchHits] = useState<NominatimHit[]>([]);

    const onDragEnd = useCallback(
        (e: L.LeafletEvent) => {
            const m = e.target as L.Marker;
            const p = m.getLatLng();
            onPositionChange(p.lat, p.lng);
        },
        [onPositionChange]
    );

    useEffect(() => {
        L.Marker.prototype.options.icon = markerIcon;
    }, []);

    /** Debounced typeahead: results while typing (no search button). */
    useEffect(() => {
        searchSessionRef.current += 1;
        const session = searchSessionRef.current;

        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }

        const q = searchText.trim();
        if (q.length < SEARCH_MIN_CHARS) {
            inFlightRef.current?.abort();
            inFlightRef.current = null;
            setSearchHits([]);
            setSearchMessage(null);
            setSearchLoading(false);
            return;
        }

        setSearchLoading(true);
        setSearchMessage(null);

        debounceTimerRef.current = setTimeout(() => {
            if (searchSessionRef.current !== session) {
                setSearchLoading(false);
                return;
            }

            const queryAtFire = searchTextRef.current.trim();
            if (queryAtFire.length < SEARCH_MIN_CHARS) {
                setSearchLoading(false);
                return;
            }

            inFlightRef.current?.abort();
            const controller = new AbortController();
            inFlightRef.current = controller;

            void (async () => {
                try {
                    const hits = await nominatimSearch(queryAtFire, controller.signal);
                    if (searchSessionRef.current !== session) return;
                    setSearchHits(hits);
                    setSearchMessage(hits.length === 0 ? searchNoResults : null);
                } catch (err: unknown) {
                    if (err instanceof DOMException && err.name === "AbortError") return;
                    if (searchSessionRef.current !== session) return;
                    setSearchHits([]);
                    setSearchMessage(searchFailed);
                } finally {
                    if (searchSessionRef.current === session) {
                        setSearchLoading(false);
                    }
                }
            })();
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
            }
            inFlightRef.current?.abort();
            inFlightRef.current = null;
        };
    }, [searchText, searchNoResults, searchFailed]);

    const pickHit = useCallback(
        (hit: NominatimHit) => {
            const nlat = parseFloat(hit.lat);
            const nlng = parseFloat(hit.lon);
            if (!Number.isFinite(nlat) || !Number.isFinite(nlng)) return;
            mapRef.current?.flyTo([nlat, nlng], 16, { duration: 0.75 });
            onPositionChange(nlat, nlng);
            setSearchHits([]);
            setSearchMessage(null);
            setSearchText("");
        },
        [onPositionChange]
    );

    return (
        <div className="space-y-2 w-full">
            {(mapTitle || mapHint) && (
                <div className="space-y-1">
                    {mapTitle ? <p className="text-sm font-medium">{mapTitle}</p> : null}
                    {mapHint ? <p className="text-xs text-muted-foreground">{mapHint}</p> : null}
                </div>
            )}
            <div
                className="relative w-full rounded-md overflow-hidden border border-border z-0 [&_.leaflet-container]:font-sans"
                style={{ height }}
            >
                <div className="absolute top-2 left-2 z-[1000] flex flex-col gap-1.5 pointer-events-none pr-2">
                    <div className="w-[min(100%,22rem)] sm:w-[min(100%,30rem)] pointer-events-auto flex flex-col gap-1.5">
                        <div className="relative w-full">
                            <Input
                                type="search"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="h-9 w-full bg-background/95 pe-9 shadow-sm backdrop-blur-sm border-border"
                                autoComplete="off"
                                aria-autocomplete="list"
                                aria-expanded={searchHits.length > 0}
                            />
                            {searchLoading ? (
                                <span className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                </span>
                            ) : null}
                        </div>
                    {searchHits.length > 0 ? (
                        <ul
                            className="max-h-40 w-full overflow-y-auto rounded-md border border-border bg-background/95 text-xs shadow-md backdrop-blur-sm"
                            role="listbox"
                        >
                            {searchHits.map((hit, i) => (
                                <li key={`${hit.lat}-${hit.lon}-${i}`} role="option">
                                    <button
                                        type="button"
                                        className="w-full px-2 py-1.5 text-left hover:bg-muted truncate"
                                        title={hit.display_name}
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => pickHit(hit)}
                                    >
                                        {hit.display_name ?? `${hit.lat}, ${hit.lon}`}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {searchMessage ? (
                        <p className="w-full rounded-md bg-background/95 px-2 py-1 text-xs text-destructive shadow-sm">
                            {searchMessage}
                        </p>
                    ) : null}
                    </div>
                </div>
                <MapContainer
                    ref={mapRef}
                    center={[lat, lng]}
                    zoom={14}
                    style={{ height: "100%", width: "100%" }}
                    scrollWheelZoom
                    className="z-0"
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapClickHandler onPick={onPositionChange} />
                    <Marker position={[lat, lng]} draggable eventHandlers={{ dragend: onDragEnd }}>
                        <Popup>
                            {lat.toFixed(6)}, {lng.toFixed(6)}
                        </Popup>
                    </Marker>
                    {radiusMeters > 0 ? (
                        <Circle
                            center={[lat, lng]}
                            radius={radiusMeters}
                            pathOptions={{
                                color: "#2563eb",
                                fillColor: "#3b82f6",
                                fillOpacity: 0.12,
                                weight: 2,
                            }}
                        />
                    ) : null}
                </MapContainer>
            </div>
        </div>
    );
}
