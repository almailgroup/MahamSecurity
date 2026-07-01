"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Autocomplete, GoogleMap, InfoWindow, Marker, useJsApiLoader } from "@react-google-maps/api";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const DEFAULT_LAT = 22.307158;
const DEFAULT_LNG = 73.181221;

/** Loaded once per page; `places` powers search/autocomplete. */
const LIBRARIES: ("places")[] = ["places"];

/**
 * Google Maps dark style — tuned for app dark mode (labels stay readable).
 * Light mode uses default roadmap (no custom styles).
 */
const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
    { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
    {
        featureType: "administrative.locality",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "poi",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "poi.park",
        elementType: "geometry",
        stylers: [{ color: "#263c3f" }],
    },
    {
        featureType: "poi.park",
        elementType: "labels.text.fill",
        stylers: [{ color: "#6b9a76" }],
    },
    {
        featureType: "road",
        elementType: "geometry",
        stylers: [{ color: "#38414e" }],
    },
    {
        featureType: "road",
        elementType: "geometry.stroke",
        stylers: [{ color: "#212a37" }],
    },
    {
        featureType: "road",
        elementType: "labels.text.fill",
        stylers: [{ color: "#9ca5b3" }],
    },
    {
        featureType: "road.highway",
        elementType: "geometry",
        stylers: [{ color: "#746855" }],
    },
    {
        featureType: "road.highway",
        elementType: "geometry.stroke",
        stylers: [{ color: "#1f2835" }],
    },
    {
        featureType: "road.highway",
        elementType: "labels.text.fill",
        stylers: [{ color: "#f3d19c" }],
    },
    {
        featureType: "transit",
        elementType: "geometry",
        stylers: [{ color: "#2f3948" }],
    },
    {
        featureType: "transit.station",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "water",
        elementType: "geometry",
        stylers: [{ color: "#17263c" }],
    },
    {
        featureType: "water",
        elementType: "labels.text.fill",
        stylers: [{ color: "#515c6d" }],
    },
];

type Props = {
    latitude: string | number;
    longitude: string | number;
    onPositionChange: (lat: number, lng: number) => void;
    mapTitle?: string;
    mapHint?: string;
    height?: number;
    radiusMeters?: number;
    searchPlaceholder?: string;
    searchNoResults?: string;
    searchFailed?: string;
    /** Hover popup above the site marker (Google map POIs do not support hover popups). */
    markerHoverTitle?: string;
    markerHoverHint?: string;
};

function parseCoord(v: string | number, fallback: number): number {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    const n = parseFloat(String(v).trim());
    return Number.isFinite(n) ? n : fallback;
}

export default function SiteLocationPicker({
    latitude,
    longitude,
    onPositionChange,
    mapTitle,
    mapHint,
    height = 400,
    radiusMeters = 100,
    searchPlaceholder = "Search area, address, or place…",
    searchNoResults = "No location found. Try a different search.",
    searchFailed = "Search failed. Please try again.",
    markerHoverTitle = "Site pin",
    markerHoverHint = "Drag the pin or click the map. Use search for an address.",
}: Props) {
    const lat = useMemo(() => parseCoord(latitude, DEFAULT_LAT), [latitude]);
    const lng = useMemo(() => parseCoord(longitude, DEFAULT_LNG), [longitude]);
    const position = useMemo(() => ({ lat, lng }), [lat, lng]);

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
    const { isLoaded, loadError } = useJsApiLoader({
        id: "site-location-google-maps",
        googleMapsApiKey: apiKey,
        libraries: LIBRARIES,
    });

    const { resolvedTheme } = useTheme();
    const mapStyles = useMemo(
        () => (resolvedTheme === "dark" ? DARK_MAP_STYLES : []),
        [resolvedTheme]
    );

    const mapRef = useRef<google.maps.Map | null>(null);
    /** Single native circle overlay — declarative `<Circle />` could leave stale duplicates on updates. */
    const radiusCircleRef = useRef<google.maps.Circle | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
    const infoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [searchMessage, setSearchMessage] = useState<string | null>(null);
    /** Site marker info — shown on hover (Google POI cards have no official hover API). */
    const [markerInfoOpen, setMarkerInfoOpen] = useState(false);

    const clearInfoCloseTimer = useCallback(() => {
        if (infoCloseTimerRef.current) {
            clearTimeout(infoCloseTimerRef.current);
            infoCloseTimerRef.current = null;
        }
    }, []);

    const openMarkerInfo = useCallback(() => {
        clearInfoCloseTimer();
        setMarkerInfoOpen(true);
    }, [clearInfoCloseTimer]);

    const scheduleCloseMarkerInfo = useCallback(() => {
        clearInfoCloseTimer();
        infoCloseTimerRef.current = setTimeout(() => setMarkerInfoOpen(false), 320);
    }, [clearInfoCloseTimer]);

    useEffect(() => () => clearInfoCloseTimer(), [clearInfoCloseTimer]);

    const onMapLoad = useCallback((map: google.maps.Map) => {
        mapRef.current = map;
        map.setOptions({ styles: mapStyles });
        setMapReady(true);
    }, [mapStyles]);

    const onMapUnmount = useCallback(() => {
        radiusCircleRef.current?.setMap(null);
        radiusCircleRef.current = null;
        mapRef.current = null;
        setMapReady(false);
    }, []);

    useEffect(() => {
        if (!isLoaded || !mapReady || typeof google === "undefined") return;
        const map = mapRef.current;
        if (!map) return;

        if (radiusMeters <= 0) {
            radiusCircleRef.current?.setMap(null);
            radiusCircleRef.current = null;
            return;
        }

        if (!radiusCircleRef.current) {
            radiusCircleRef.current = new google.maps.Circle({
                map,
                center: position,
                radius: radiusMeters,
                strokeColor: "#2563eb",
                strokeOpacity: 0.9,
                strokeWeight: 2,
                fillColor: "#3b82f6",
                fillOpacity: 0.12,
                clickable: false,
            });
            return;
        }

        radiusCircleRef.current.setMap(map);
        radiusCircleRef.current.setCenter(position);
        radiusCircleRef.current.setRadius(radiusMeters);
    }, [isLoaded, mapReady, position, radiusMeters]);

    useEffect(() => {
        return () => {
            radiusCircleRef.current?.setMap(null);
            radiusCircleRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (mapRef.current) {
            mapRef.current.setOptions({ styles: mapStyles });
        }
    }, [mapStyles]);

    const handleMapClick = useCallback(
        (e: google.maps.MapMouseEvent) => {
            const ll = e.latLng;
            if (!ll) return;
            onPositionChange(ll.lat(), ll.lng());
        },
        [onPositionChange]
    );

    const handleMarkerDragEnd = useCallback(
        (e: google.maps.MapMouseEvent) => {
            const ll = e.latLng;
            if (!ll) return;
            onPositionChange(ll.lat(), ll.lng());
        },
        [onPositionChange]
    );

    const onAutocompleteLoad = useCallback((ac: google.maps.places.Autocomplete) => {
        autocompleteRef.current = ac;
    }, []);

    const onPlaceChanged = useCallback(() => {
        const ac = autocompleteRef.current;
        if (!ac) return;
        try {
            const place = ac.getPlace();
            const loc = place.geometry?.location;
            if (!loc) {
                setSearchMessage(searchNoResults);
                return;
            }
            const nlat = loc.lat();
            const nlng = loc.lng();
            onPositionChange(nlat, nlng);
            mapRef.current?.panTo({ lat: nlat, lng: nlng });
            mapRef.current?.setZoom(16);
            setSearchMessage(null);
        } catch {
            setSearchMessage(searchFailed);
        }
    }, [onPositionChange, searchFailed, searchNoResults]);

    const mapOptions = useMemo(
        (): google.maps.MapOptions => ({
            styles: mapStyles,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            gestureHandling: "greedy",
            /** Prevents Google POI pins from opening the default white info card (stays open on other clicks). */
            clickableIcons: false,
        }),
        [mapStyles]
    );

    if (loadError) {
        return (
            <div className="space-y-2 w-full">
                {(mapTitle || mapHint) && (
                    <div className="space-y-1">
                        {mapTitle ? <p className="text-sm font-medium">{mapTitle}</p> : null}
                        {mapHint ? <p className="text-xs text-muted-foreground">{mapHint}</p> : null}
                    </div>
                )}
                <div
                    className="flex min-h-[200px] w-full items-center justify-center rounded-md border border-destructive/50 bg-muted/40 px-4 text-center text-sm text-destructive"
                    style={{ height }}
                >
                    {searchFailed}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-2 w-full">
            {(mapTitle || mapHint) && (
                <div className="space-y-1">
                    {mapTitle ? <p className="text-sm font-medium">{mapTitle}</p> : null}
                    {mapHint ? <p className="text-xs text-muted-foreground">{mapHint}</p> : null}
                </div>
            )}
            <div
                className="relative w-full rounded-md overflow-hidden border border-border z-0 bg-muted/30"
                style={{ height }}
            >
                <div
                    className="absolute top-2 left-2 z-[1] flex w-[min(100%,22rem)] flex-col gap-1.5 sm:w-[min(100%,30rem)]"
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                                 event.preventDefault();
                            event.stopPropagation();
                        }
                    }}
                >
                    {!isLoaded ? (
                        <div className="flex h-9 items-center gap-2 rounded-md border-2 border-slate-300 bg-white px-3 text-xs text-muted-foreground shadow-lg ring-1 ring-black/5 dark:border-border dark:bg-card dark:ring-0 dark:shadow-md">
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                            Loading map…
                        </div>
                    ) : (
                        <>
                            <Autocomplete
                                onLoad={onAutocompleteLoad}
                                onPlaceChanged={onPlaceChanged}
                                options={{
                                    fields: ["geometry", "formatted_address", "name"],
                                }}
                            >
                                <Input
                                    type="search"
                                    placeholder={searchPlaceholder}
                                    className={cn(
                                        "h-9 w-full !min-h-0 pe-3",
                                        "border-2 !border-slate-300 !bg-white text-foreground shadow-lg ring-1 ring-black/[0.08]",
                                        "placeholder:text-slate-500",
                                        "focus-visible:!ring-2 focus-visible:!ring-primary/35",
                                        "dark:!border-border dark:!bg-card dark:text-white/90 dark:placeholder:text-white/50",
                                        "dark:shadow-md dark:ring-0"
                                    )}
                                    autoComplete="off"
                                />
                            </Autocomplete>
                            {searchMessage ? (
                                <p className="w-full rounded-md border-2 border-destructive/30 bg-white px-2 py-1 text-xs text-destructive shadow-md dark:border-destructive/40 dark:bg-card">
                                    {searchMessage}
                                </p>
                            ) : null}
                        </>
                    )}
                </div>

                {isLoaded ? (
                    <GoogleMap
                        mapContainerStyle={{ width: "100%", height: "100%" }}
                        center={position}
                        zoom={14}
                        options={mapOptions}
                        onClick={handleMapClick}
                        onLoad={onMapLoad}
                        onUnmount={onMapUnmount}
                    >
                        <Marker
                            position={position}
                            draggable
                            onDragEnd={handleMarkerDragEnd}
                            onMouseOver={openMarkerInfo}
                            onMouseOut={scheduleCloseMarkerInfo}
                        >
                            {markerInfoOpen ? (
                                <InfoWindow
                                    onCloseClick={() => setMarkerInfoOpen(false)}
                                    options={{
                                        disableAutoPan: true,
                                        ...(typeof google !== "undefined"
                                            ? { pixelOffset: new google.maps.Size(0, -36) }
                                            : {}),
                                    }}
                                >
                                    <div
                                        className="min-w-[200px] px-0.5 py-1 text-xs text-gray-900"
                                        onMouseEnter={clearInfoCloseTimer}
                                        onMouseOut={scheduleCloseMarkerInfo}
                                    >
                                        <p className="font-semibold text-gray-800">{markerHoverTitle}</p>
                                        <p className="mt-1 font-mono tabular-nums">
                                            {lat.toFixed(6)}, {lng.toFixed(6)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-gray-600">{markerHoverHint}</p>
                                    </div>
                                </InfoWindow>
                            ) : null}
                        </Marker>
                    </GoogleMap>
                ) : (
                    <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
                    </div>
                )}
            </div>
        </div>
    );
}
