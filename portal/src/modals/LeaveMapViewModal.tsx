"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import moment from "moment";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import type { Libraries } from "@react-google-maps/api/dist/utils/make-load-script-url";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

interface Attendance {
   _id: string;
   checkIn: string;
   checkOut: string;
   manualCheckIn: boolean;
   manualCheckOut: boolean;
   checkInLocation: {
      address: {
         fullAddress: string;
         country: string;
         state: string;
         city: string;
         street: string;
         zipCode: string;
      };
      countryId: string | null;
      stateId: string | null;
      cityId: string | null;
      location: {
         type: string;
         coordinates: number[];
      };
   };
   checkOutLocation: {
      address: {
         fullAddress: string;
         country: string;
         state: string;
         city: string;
         street: string;
         zipCode: string;
      };
      countryId: string | null;
      stateId: string | null;
      cityId: string | null;
      location: {
         type: string;
         coordinates: number[];
      };
   };
}

interface MapViewModalProps {
   attendances: Attendance[];
   guardName: string;
   date: string;
   onClose: () => void;
   t: (key: string) => string;
}

interface LocationEntry {
   id: string;
   type: "checkin" | "checkout";
   time: string;
   address: string;
   /** Normalized for Google Maps (handles GeoJSON [lng,lat] vs client [lat,lng]). */
   latLng: google.maps.LatLngLiteral;
   attendanceId: string;
}

/**
 * MongoDB GeoJSON uses [longitude, latitude]; many mobile/web clients send [latitude, longitude].
 * If we always treat the array as GeoJSON, swapped rows plot in the ocean (e.g. lat ≈ 72°).
 */
function coordinatesPairToLatLng(pair: [number, number]): google.maps.LatLngLiteral {
   const [a, b] = pair;
   if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return { lat: 0, lng: 0 };
   }

   const aInLatRange = Math.abs(a) <= 90;
   const bInLatRange = Math.abs(b) <= 90;

   // One value cannot be latitude → identify longitude and use GeoJSON order.
   if (!aInLatRange && bInLatRange) {
      return { lat: b, lng: a };
   }
   if (aInLatRange && !bInLatRange) {
      return { lat: a, lng: b };
   }

   // South Asia (India, etc.): E lng ~60–100°, N lat ~5–42°
   const looksGeoJsonIndia = a >= 60 && a <= 100 && b >= 5 && b <= 42;
   const looksLatLngIndia = b >= 60 && b <= 100 && a >= 5 && a <= 42;
   if (looksGeoJsonIndia && !looksLatLngIndia) {
      return { lat: b, lng: a };
   }
   if (looksLatLngIndia && !looksGeoJsonIndia) {
      return { lat: a, lng: b };
   }

   // Middle East / Gulf: lng ~35–65°E, lat ~12–35°N
   const looksGeoJsonMena = a >= 35 && a <= 65 && b >= 12 && b <= 35;
   const looksLatLngMena = b >= 35 && b <= 65 && a >= 12 && a <= 35;
   if (looksGeoJsonMena && !looksLatLngMena) {
      return { lat: b, lng: a };
   }
   if (looksLatLngMena && !looksGeoJsonMena) {
      return { lat: a, lng: b };
   }

   // Americas: common mobile order [lat N+, lng W−]
   if (a > 10 && a < 72 && b < 0 && b > -180) {
      return { lat: a, lng: b };
   }

   // Default GeoJSON [longitude, latitude]
   return { lat: b, lng: a };
}

const libraries: Libraries = ["places"];

const mapContainerStyle: React.CSSProperties = {
   width: "100%",
   height: "100%",
};

const MapViewModal: React.FC<MapViewModalProps> = ({ attendances, guardName, date, onClose, t }) => {
   const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
   const { isLoaded, loadError } = useJsApiLoader({
      id: "attendance-map-view-script",
      googleMapsApiKey: apiKey,
      libraries,
   });

   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const [selectedLocation, setSelectedLocation] = useState<LocationEntry | null>(null);
   const [allLocations, setAllLocations] = useState<LocationEntry[]>([]);
   const [map, setMap] = useState<google.maps.Map | null>(null);

   useEffect(() => {
      const locations: LocationEntry[] = [];

      attendances.forEach((attendance) => {
         if (attendance?.checkInLocation?.location?.coordinates?.length === 2) {
            const raw = attendance.checkInLocation.location.coordinates as [number, number];
            locations.push({
               id: `checkin-${attendance?._id}`,
               type: "checkin",
               time: formatDateInTimezone(attendance?.checkIn, companyTimezone, "hh:mm A"),
               address: attendance?.checkInLocation?.address?.fullAddress,
               latLng: coordinatesPairToLatLng(raw),
               attendanceId: attendance?._id,
            });
         }

         if (
            attendance?.checkOut &&
            attendance?.checkOutLocation?.location?.coordinates?.length === 2 &&
            attendance?.checkOutLocation?.location?.coordinates[0] !== 0 &&
            attendance?.checkOutLocation?.location?.coordinates[1] !== 0
         ) {
            const rawOut = attendance.checkOutLocation.location.coordinates as [number, number];
            locations.push({
               id: `checkout-${attendance?._id}`,
               type: "checkout",
               time: formatDateInTimezone(attendance?.checkOut, companyTimezone, "hh:mm A"),
               address: attendance?.checkOutLocation?.address?.fullAddress,
               latLng: coordinatesPairToLatLng(rawOut),
               attendanceId: attendance?._id,
            });
         }
      });

      setAllLocations(locations);
      if (locations?.length > 0) {
         setSelectedLocation(locations[0]);
      }
   }, [attendances]);

   const formatDate = (dateString: string) => {
      return formatDateInTimezone(dateString, companyTimezone, "DD MMM YYYY");
   };

   const handleLocationSelect = useCallback(
      (location: LocationEntry) => {
         setSelectedLocation(location);
         if (map && typeof google !== "undefined") {
            map.panTo(location.latLng);
            map.setZoom(16);
         }
      },
      [map]
   );

   const mapCenter = useMemo(() => {
      if (!selectedLocation) return { lat: 0, lng: 0 };
      return selectedLocation.latLng;
   }, [selectedLocation]);

   const mapOptions = useMemo((): google.maps.MapOptions => {
      const roadmap =
         typeof google !== "undefined" ? google.maps.MapTypeId.ROADMAP : ("roadmap" as google.maps.MapTypeId);
      return {
         zoom: 16,
         mapTypeId: roadmap,
         streetViewControl: false,
         mapTypeControl: true,
         fullscreenControl: true,
         zoomControl: true,
      };
   }, [isLoaded]);

   const onMapLoad = useCallback((m: google.maps.Map) => {
      setMap(m);
   }, []);

   const onMapUnmount = useCallback(() => {
      setMap(null);
   }, []);

   /** Fit all pins once; sidebar changes pan to the selected pin. */
   useEffect(() => {
      if (!map || allLocations.length === 0 || typeof google === "undefined") return;

      if (allLocations.length === 1) {
         const loc = allLocations[0];
         map.setCenter(loc.latLng);
         map.setZoom(16);
         return;
      }

      const bounds = new google.maps.LatLngBounds();
      allLocations.forEach((loc) => {
         bounds.extend(loc.latLng);
      });
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
   }, [map, allLocations]);

   const getMarkerIcon = useCallback(
      (type: "checkin" | "checkout", isSelected: boolean) => {
         if (typeof google === "undefined") return undefined;
         return {
            path: google.maps.SymbolPath.CIRCLE,
            scale: isSelected ? 11 : 8,
            fillColor: type === "checkin" ? "#22c55e" : "#ef4444",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: isSelected ? 3 : 2,
         };
      },
      []
   );

   const modalShell = (children: React.ReactNode) => (
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
         <div className="bg-card w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col border border-border shadow-lg">
            <div className="bg-card text-foreground px-4 py-3 flex justify-between items-center shrink-0 border-b border-border">
               <h2 className="text-lg font-medium">
                  {t("attendance.map_view")} - {formatDate(date)} - {guardName}
               </h2>
               <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
                  <X className="h-5 w-5" />
               </button>
            </div>
            {children}
         </div>
      </div>
   );

   if (!apiKey) {
      return modalShell(
         <div className="flex-1 flex items-center justify-center p-8 text-center text-gray-700">
            <p>{t("attendance.map_missing_api_key")}</p>
         </div>
      );
   }

   if (loadError) {
      return modalShell(
         <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2">
            <p className="text-red-600 font-medium">{t("attendance.map_load_error")}</p>
            <p className="text-sm text-gray-600">{loadError.message}</p>
         </div>
      );
   }

   if (!isLoaded) {
      return modalShell(
         <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" />
            <p className="text-gray-600">{t("attendance.map_loading")}</p>
         </div>
      );
   }

   return modalShell(
      <div className="flex flex-1 min-h-0 overflow-hidden">
         <div className="w-64 bg-card text-foreground overflow-y-auto shrink-0 border-r border-border">
            <div className="p-4 border-b border-border">
               <h3 className="text-sm font-medium text-foreground">{t("attendance.web_clock_in")}</h3>
            </div>

            {allLocations.map((location) => (
               <button
                  type="button"
                  key={location.id}
                  className={`w-full text-left cursor-pointer transition-colors p-4 border-b border-border flex items-center gap-3 ${
                     selectedLocation?.id === location.id ? "bg-primary/10 dark:bg-white/10" : "hover:bg-muted"
                  }`}
                  onClick={() => handleLocationSelect(location)}
               >
                  <div
                     className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                        location.type === "checkin" ? "bg-green-500" : "bg-red-500"
                     }`}
                  >
                     {location.type === "checkin" ? "↓" : "↑"}
                  </div>
                  <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-1">
                        <span
                           className={`text-xs ${location.type === "checkin" ? "text-green-400" : "text-red-400"}`}
                        >
                           ✓
                        </span>
                        <span className="font-medium">{location.time}</span>
                     </div>
                     <div className="text-xs text-muted-foreground truncate">
                        {location?.address?.length > 25 ? `${location?.address?.substring(0, 25)}...` : location?.address}
                     </div>
                  </div>
               </button>
            ))}
         </div>

         <div className="flex-1 bg-gray-100 relative overflow-hidden min-h-0 min-w-0">
            {selectedLocation ? (
               <div className="absolute inset-0 flex flex-col">
                  <GoogleMap
                     mapContainerStyle={mapContainerStyle}
                     center={mapCenter}
                     zoom={16}
                     options={mapOptions}
                     onLoad={onMapLoad}
                     onUnmount={onMapUnmount}
                  >
                     {allLocations.map((location) => (
                        <Marker
                           key={location.id}
                           position={location.latLng}
                           icon={getMarkerIcon(location.type, selectedLocation?.id === location.id)}
                           onClick={() => handleLocationSelect(location)}
                           title={`${location.type === "checkin" ? t("attendance.check_in") : t("attendance.check_out")} ${location.time}`}
                        />
                     ))}
                  </GoogleMap>

                  <div className="absolute top-2 left-2 bg-white rounded-lg shadow-lg p-4 max-w-sm z-[1] pointer-events-none">
                     <div className="flex items-center gap-2 mb-2">
                        <div
                           className={`w-4 h-4 rounded-full ${
                              selectedLocation.type === "checkin" ? "bg-green-500" : "bg-red-500"
                           }`}
                        />
                        <span className="font-medium text-gray-900">
                           {selectedLocation.type === "checkin" ? t("attendance.check_in") : t("attendance.check_out")}:{" "}
                           {selectedLocation.time}
                        </span>
                     </div>
                     <p className="text-sm text-gray-600">{selectedLocation.address}</p>
                     <div className="mt-2 text-xs text-gray-500">
                        {t("attendance.coordinates")}: {selectedLocation.latLng.lat.toFixed(6)},{" "}
                        {selectedLocation.latLng.lng.toFixed(6)}
                     </div>
                  </div>

                  <div className="absolute bottom-3 right-3 z-[1]">
                     <a
                        href={`https://www.google.com/maps?q=${selectedLocation.latLng.lat},${selectedLocation.latLng.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-medium shadow"
                     >
                        {t("attendance.open_in_google_maps")}
                     </a>
                  </div>
               </div>
            ) : (
               <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500 text-lg">{t("attendance.no_location_data")}</p>
               </div>
            )}
         </div>
      </div>
   );
};

export default MapViewModal;
