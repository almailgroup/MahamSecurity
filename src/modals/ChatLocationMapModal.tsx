"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { Loader } from "lucide-react";

type LatLng = { lat: number; lng: number };

type Props = {
    open: boolean;
    loading: boolean;
    position: LatLng | null;
    onClose: () => void;
    onSubmit: () => void;
    t: (key: string, options?: Record<string, unknown>) => string;
};

const mapContainerStyle = { width: "100%", height: "360px" };
const previewMapStyle = { width: "240px", height: "140px" };

export const ChatLocationPreview = ({ lat, lng }: { lat: number; lng: number }) => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
    const { isLoaded } = useJsApiLoader({
        id: "inbox-location-map-script",
        googleMapsApiKey: apiKey,
    });
    const position = { lat: Number(lat), lng: Number(lng) };
    const href = `https://www.google.com/maps?q=${position.lat},${position.lng}`;

    return (
        <div className="relative mb-1 h-[140px] w-[240px] overflow-hidden rounded-lg bg-black/20">
            {isLoaded && apiKey ? (
                <GoogleMap
                    mapContainerStyle={previewMapStyle}
                    center={position}
                    zoom={15}
                    options={{
                        disableDefaultUI: true,
                        gestureHandling: "none",
                        clickableIcons: false,
                        keyboardShortcuts: false,
                    }}
                >
                    <Marker position={position} />
                </GoogleMap>
            ) : (
                <div className="flex h-full w-full items-center justify-center">
                    <Loader className="h-4 w-4 animate-spin" />
                </div>
            )}
            <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="absolute inset-0 z-10"
                aria-label="Location"
            />
        </div>
    );
};

const ChatLocationMapModal = ({ open, loading, position, onClose, onSubmit, t }: Props) => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
    const { isLoaded, loadError } = useJsApiLoader({
        id: "inbox-location-map-script",
        googleMapsApiKey: apiKey,
    });

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
                <DialogHeader>
                    <DialogTitle>{t("inbox.share_location") || "Share location"}</DialogTitle>
                </DialogHeader>
                <div className="px-5 pt-4">
                    <div className="overflow-hidden rounded-xl border border-border">
                        {loading || !position ? (
                            <div className="flex h-[360px] items-center justify-center gap-2 text-sm text-foreground/70">
                                <Loader className="h-4 w-4 animate-spin" />
                                {t("inbox.finding_location") || "Finding your location…"}
                            </div>
                        ) : loadError || !apiKey ? (
                            <div className="flex h-[360px] items-center justify-center px-6 text-center text-sm text-foreground/70">
                                {t("inbox.location_unavailable") || "Location is not available on this device."}
                            </div>
                        ) : !isLoaded ? (
                            <div className="flex h-[360px] items-center justify-center gap-2 text-sm text-foreground/70">
                                <Loader className="h-4 w-4 animate-spin" />
                                {t("inbox.finding_location") || "Finding your location…"}
                            </div>
                        ) : (
                            <GoogleMap
                                mapContainerStyle={mapContainerStyle}
                                center={position}
                                zoom={16}
                                options={{
                                    streetViewControl: false,
                                    mapTypeControl: false,
                                    fullscreenControl: false,
                                }}
                            >
                                <Marker position={position} />
                            </GoogleMap>
                        )}
                    </div>
                </div>
                <div className="mt-4 flex justify-end gap-2 border-t border-border px-5 py-4">
                    <Button type="button" variant="outline" onClick={onClose}>
                        {t("common.cancel") || "Cancel"}
                    </Button>
                    <Button
                        type="button"
                        className="bg-white text-black hover:bg-white/90"
                        disabled={loading || !position}
                        onClick={onSubmit}
                    >
                        {t("inbox.send_location") || "Send location"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ChatLocationMapModal;
