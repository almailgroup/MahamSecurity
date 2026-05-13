"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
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
   coordinates: [number, number];
   attendanceId: string;
}

/**
 * MongoDB GeoJSON Point is [longitude, latitude]. Some clients send [latitude, longitude].
 * Google Maps `q=` expects latitude,longitude. Pick the interpretation with a more plausible
 * inhabited latitude; on tie prefer GeoJSON order so correct [lng, lat] rows stay unchanged.
 */
function coordinatesToLatLng(coords: [number, number]): { lat: number; lng: number } {
   const [a, b] = coords;
   if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return { lat: 0, lng: 0 };
   }
   if (Math.abs(a) > 90) {
      return { lat: b, lng: a };
   }
   if (Math.abs(b) > 90) {
      return { lat: a, lng: b };
   }

   const asGeoJSON = { lat: b, lng: a };
   const asLatFirst = { lat: a, lng: b };

   const score = (lat: number, lng: number) => {
      let s = 0;
      if (Math.abs(lat) <= 60) s += 2;
      if (Math.abs(lat) <= 55) s += 1;
      if (Math.abs(lng) <= 180) s += 1;
      if (Math.abs(lat) > 65) s -= 3;
      if (Math.abs(lat) > 85) s -= 10;
      return s;
   };

   const sGeo = score(asGeoJSON.lat, asGeoJSON.lng);
   const sAlt = score(asLatFirst.lat, asLatFirst.lng);
   if (sAlt > sGeo) {
      return asLatFirst;
   }
   return asGeoJSON;
}

const MapViewModal: React.FC<MapViewModalProps> = ({ attendances, guardName, date, onClose, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const [selectedLocation, setSelectedLocation] = useState<LocationEntry | null>(null);
   const [allLocations, setAllLocations] = useState<LocationEntry[]>([]);

   // Process all locations from attendances
   useEffect(() => {
      const locations: LocationEntry[] = [];

      attendances.forEach((attendance) => {
         // Add check-in location
         if (attendance?.checkInLocation?.location?.coordinates?.length === 2) {
            locations.push({
               id: `checkin-${attendance?._id}`,
               type: "checkin",
               time: formatDateInTimezone(attendance?.checkIn, companyTimezone, "hh:mm A"),
               address: attendance?.checkInLocation?.address?.fullAddress,
               coordinates: [
                  attendance?.checkInLocation?.location?.coordinates[0],
                  attendance?.checkInLocation?.location?.coordinates[1],
               ],
               attendanceId: attendance?._id,
            });
         }

         // Add check-out location
         if (
            attendance?.checkOut &&
            attendance?.checkOutLocation?.location?.coordinates?.length === 2 &&
            attendance?.checkOutLocation?.location?.coordinates[0] !== 0 &&
            attendance?.checkOutLocation?.location?.coordinates[1] !== 0
         ) {
            locations.push({
               id: `checkout-${attendance?._id}`,
               type: "checkout",
               time: formatDateInTimezone(attendance?.checkOut, companyTimezone, "hh:mm A"),
               address: attendance?.checkOutLocation?.address?.fullAddress,
               coordinates: [
                  attendance?.checkOutLocation?.location?.coordinates[0],
                  attendance?.checkOutLocation?.location?.coordinates[1],
               ],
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

   const handleLocationSelect = (location: LocationEntry) => {
      setSelectedLocation(location);
   };

   // Generate Google Maps embed URL (q= latitude,longitude)
   const getGoogleMapsUrl = (location: LocationEntry) => {
      const { lat, lng } = coordinatesToLatLng(location.coordinates);
      const zoom = 16;

      // Using Google Maps embed URL format that doesn't require API key
      return `https://maps.google.com/maps?width=100%&height=100%&hl=en&q=${lat},${lng}&t=&z=${zoom}&ie=UTF8&iwloc=B&output=embed`;
   };

   return (
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
         <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
            {/* Header */}
            <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
               <h2 className="text-lg font-medium">
                  {t("attendance.map_view")} - {formatDate(date)} - {guardName}
               </h2>
               <button onClick={onClose} className="text-white hover:text-gray-300">
                  <X className="h-5 w-5" />
               </button>
            </div>

            <div className="flex flex-1 overflow-hidden">
               {/* Left sidebar with locations */}
               <div className="w-64 bg-gray-900 text-white overflow-y-auto">
                  <div className="p-4 border-b border-gray-700">
                     <h3 className="text-sm font-medium text-gray-300">{t("attendance.web_clock_in")}</h3>
                  </div>

                  {allLocations.map((location) => (
                     <div
                        key={location.id}
                        className={`cursor-pointer transition-colors p-4 border-b border-gray-700 flex items-center gap-3 ${selectedLocation?.id === location.id ? "bg-gray-700" : "hover:bg-gray-800"
                           }`}
                        onClick={() => handleLocationSelect(location)}
                     >
                        <div
                           className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${location.type === "checkin" ? "bg-green-500" : "bg-red-500"
                              }`}
                        >
                           {location.type === "checkin" ? "↓" : "↑"}
                        </div>
                        <div className="flex-1">
                           <div className="flex items-center gap-1">
                              <span
                                 className={`text-xs ${location.type === "checkin" ? "text-green-400" : "text-red-400"
                                    }`}
                              >
                                 ✓
                              </span>
                              <span className="font-medium">{location.time}</span>
                           </div>
                           <div className="text-xs text-gray-400 truncate">
                              {location?.address?.length > 25
                                 ? `${location?.address?.substring(0, 25)}...`
                                 : location?.address}
                           </div>
                        </div>
                     </div>
                  ))}
               </div>

               {/* Map container */}
               <div className="flex-1 bg-gray-100 relative overflow-hidden">
                  {selectedLocation ? (
                     <div className="w-full h-full relative">
                        {/* Google Maps iframe */}
                        <iframe
                           key={selectedLocation.id}
                           src={getGoogleMapsUrl(selectedLocation)}
                           width="100%"
                           height="100%"
                           frameBorder="0"
                           style={{ border: 0 }}
                           allowFullScreen
                           loading="lazy"
                           referrerPolicy="no-referrer-when-downgrade"
                           title="Google Maps Location"
                        />

                        {/* Location info overlay */}
                        <div className="absolute top-2 left-2 bg-white rounded-lg shadow-lg p-4 max-w-sm">
                           <div className="flex items-center gap-2 mb-2">
                              <div
                                 className={`w-4 h-4 rounded-full ${selectedLocation.type === "checkin" ? "bg-green-500" : "bg-red-500"
                                    }`}
                              ></div>
                              <span className="font-medium text-gray-900">
                                 {selectedLocation.type === "checkin"
                                    ? t("attendance.check_in")
                                    : t("attendance.check_out")}
                                 : {selectedLocation.time}
                              </span>
                           </div>
                           <p className="text-sm text-gray-600">{selectedLocation.address}</p>
                           <div className="mt-2 text-xs text-gray-500">
                              {t("attendance.coordinates")}:{" "}
                              {(() => {
                                 const { lat, lng } = coordinatesToLatLng(selectedLocation.coordinates);
                                 return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
                              })()}
                           </div>
                        </div>
                     </div>
                  ) : (
                     <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500 text-lg">{t("attendance.no_location_data")}</p>
                     </div>
                  )}
               </div>
            </div>
         </div>
      </div>
   );
};

export default MapViewModal;

// "use client"

// import React, { useState, useEffect } from "react"
// import { X } from "lucide-react"
// import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api"

// interface Attendance {
//     _id: string
//     checkIn: string
//     checkOut: string
//     manualCheckIn: boolean
//     manualCheckOut: boolean
//     checkInLocation: {
//         address: {
//             fullAddress: string
//             country: string
//             state: string
//             city: string
//             street: string
//             zipCode: string
//         }
//         countryId: string | null
//         stateId: string | null
//         cityId: string | null
//         location: {
//             type: string
//             coordinates: number[]
//         }
//     }
//     checkOutLocation: {
//         address: {
//             fullAddress: string
//             country: string
//             state: string
//             city: string
//             street: string
//             zipCode: string
//         }
//         countryId: string | null
//         stateId: string | null
//         cityId: string | null
//         location: {
//             type: string
//             coordinates: number[]
//         }
//     }
// }

// interface MapViewModalProps {
//     attendances: Attendance[]
//     guardName: string
//     date: string
//     onClose: () => void
// }

// interface LocationEntry {
//     id: string
//     type: 'checkin' | 'checkout'
//     time: string
//     address: string
//     coordinates: [number, number]
//     attendanceId: string
// }

// const MapViewModal: React.FC<MapViewModalProps> = ({ attendances, guardName, date, onClose }) => {
//     const [selectedLocation, setSelectedLocation] = useState<LocationEntry | null>(null)
//     const [allLocations, setAllLocations] = useState<LocationEntry[]>([])
//     const [mapCenter, setMapCenter] = useState({ lat: 0, lng: 0 })

//     // Load Google Maps API
//     const { isLoaded, loadError } = useJsApiLoader({
//         id: 'google-map-script',
//         googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "YOUR_API_KEY_HERE",
//         libraries: ['places']
//     })

//     // Map container style
//     const mapContainerStyle = {
//         width: '100%',
//         height: '100%'
//     }

//     // Map options
//     const mapOptions = {
//         zoom: 16,
//         mapTypeId: 'roadmap',
//         streetViewControl: false,
//         mapTypeControl: true,
//         fullscreenControl: true,
//         zoomControl: true,
//     }

//     // Process all locations from attendances
//     useEffect(() => {
//         const locations: LocationEntry[] = []

//         attendances.forEach(attendance => {
//             // Add check-in location
//             if (attendance?.checkInLocation?.location?.coordinates?.length === 2) {
//                 locations.push({
//                     id: `checkin-${attendance?._id}`,
//                     type: 'checkin',
//                     time: new Date(attendance?.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
//                     address: attendance?.checkInLocation?.address?.fullAddress,
//                     coordinates: [
//                         attendance?.checkInLocation?.location?.coordinates[0],
//                         attendance?.checkInLocation?.location?.coordinates[1]
//                     ],
//                     attendanceId: attendance?._id
//                 })
//             }

//             // Add check-out location
//             if (attendance?.checkOut &&
//                 attendance?.checkOutLocation?.location?.coordinates?.length === 2 &&
//                 attendance?.checkOutLocation?.location?.coordinates[0] !== 0 &&
//                 attendance?.checkOutLocation?.location?.coordinates[1] !== 0) {
//                 locations.push({
//                     id: `checkout-${attendance?._id}`,
//                     type: 'checkout',
//                     time: new Date(attendance?.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
//                     address: attendance?.checkOutLocation?.address?.fullAddress,
//                     coordinates: [
//                         attendance?.checkOutLocation?.location?.coordinates[0],
//                         attendance?.checkOutLocation?.location?.coordinates[1]
//                     ],
//                     attendanceId: attendance?._id
//                 })
//             }
//         })

//         setAllLocations(locations)
//         if (locations?.length > 0) {
//             setSelectedLocation(locations[0])
//             // Set map center to first location
//             setMapCenter({
//                 lat: locations[0].coordinates[1],
//                 lng: locations[0].coordinates[0]
//             })
//         }
//     }, [attendances])

//     const formatDate = (dateString: string) => {
//         return new Date(dateString).toLocaleDateString('en-GB', {
//             day: '2-digit',
//             month: 'short',
//             year: 'numeric'
//         })
//     }

//     const handleLocationSelect = (location: LocationEntry) => {
//         setSelectedLocation(location)
//         // Update map center when location is selected
//         setMapCenter({
//             lat: location.coordinates[1],
//             lng: location.coordinates[0]
//         })
//     }

//     // Custom marker icons
//     const getMarkerIcon = (type: 'checkin' | 'checkout', isSelected: boolean) => {
//         if (!isLoaded) return undefined

//         return {
//             url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
//                 <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
//                     <circle cx="16" cy="16" r="12" fill="${type === 'checkin' ? '#10b981' : '#ef4444'}" stroke="white" stroke-width="${isSelected ? '4' : '2'}"/>
//                     <text x="16" y="20" text-anchor="middle" fill="white" font-family="Arial" font-size="14" font-weight="bold">
//                         ${type === 'checkin' ? '↓' : '↑'}
//                     </text>
//                 </svg>
//             `)}`,
//             scaledSize: new window.google.maps.Size(32, 32),
//             anchor: new window.google.maps.Point(16, 16)
//         }
//     }

//     // Handle loading and error states
//     if (loadError) {
//         return (
//             <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
//                 <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
//                     <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
//                         <h2 className="text-lg font-medium">MAP VIEW - Error</h2>
//                         <button onClick={onClose} className="text-white hover:text-gray-300">
//                             <X className="h-5 w-5" />
//                         </button>
//                     </div>
//                     <div className="flex-1 flex items-center justify-center">
//                         <div className="text-center">
//                             <p className="text-red-500 text-lg mb-2">Error loading Google Maps</p>
//                             <p className="text-gray-600">Please check your API key and internet connection</p>
//                         </div>
//                     </div>
//                 </div>
//             </div>
//         )
//     }

//     if (!isLoaded) {
//         return (
//             <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
//                 <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
//                     <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
//                         <h2 className="text-lg font-medium">MAP VIEW - Loading...</h2>
//                         <button onClick={onClose} className="text-white hover:text-gray-300">
//                             <X className="h-5 w-5" />
//                         </button>
//                     </div>
//                     <div className="flex-1 flex items-center justify-center">
//                         <div className="text-center">
//                             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
//                             <p className="text-gray-600">Loading Google Maps...</p>
//                         </div>
//                     </div>
//                 </div>
//             </div>
//         )
//     }

//     return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
//             <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
//                 {/* Header */}
//                 <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
//                     <h2 className="text-lg font-medium">
//                         MAP VIEW - {formatDate(date)} - {guardName}
//                     </h2>
//                     <button onClick={onClose} className="text-white hover:text-gray-300">
//                         <X className="h-5 w-5" />
//                     </button>
//                 </div>

//                 <div className="flex flex-1 overflow-hidden">
//                     {/* Left sidebar with locations */}
//                     <div className="w-64 bg-gray-900 text-white overflow-y-auto">
//                         <div className="p-4 border-b border-gray-700">
//                             <h3 className="text-sm font-medium text-gray-300">WEB CLOCK IN</h3>
//                         </div>

//                         {allLocations.map((location) => (
//                             <div
//                                 key={location.id}
//                                 className={`cursor-pointer transition-colors p-4 border-b border-gray-700 flex items-center gap-3 ${selectedLocation?.id === location.id ? "bg-gray-700" : "hover:bg-gray-800"
//                                     }`}
//                                 onClick={() => handleLocationSelect(location)}
//                             >
//                                 <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${location.type === 'checkin' ? 'bg-green-500' : 'bg-red-500'
//                                     }`}>
//                                     {location.type === 'checkin' ? '↓' : '↑'}
//                                 </div>
//                                 <div className="flex-1">
//                                     <div className="flex items-center gap-1">
//                                         <span className={`text-xs ${location.type === 'checkin' ? 'text-green-400' : 'text-red-400'
//                                             }`}>✓</span>
//                                         <span className="font-medium">{location.time}</span>
//                                     </div>
//                                     <div className="text-xs text-gray-400 truncate">
//                                         {location?.address?.length > 25
//                                             ? `${location?.address?.substring(0, 25)}...`
//                                             : location?.address}
//                                     </div>
//                                 </div>
//                             </div>
//                         ))}
//                     </div>

//                     {/* Map container */}
//                     <div className="flex-1 bg-gray-100 relative overflow-hidden">
//                         {selectedLocation && mapCenter.lat !== 0 && mapCenter.lng !== 0 ? (
//                             <div className="w-full h-full relative">
//                                 {/* Google Maps component */}
//                                 <GoogleMap
//                                     mapContainerStyle={mapContainerStyle}
//                                     center={mapCenter}
//                                     zoom={16}
//                                     options={mapOptions}
//                                 >
//                                     {/* Render all location markers */}
//                                     {allLocations.map((location) => (
//                                         <Marker
//                                             key={location.id}
//                                             position={{
//                                                 lat: location.coordinates[1],
//                                                 lng: location.coordinates[0]
//                                             }}
//                                             icon={getMarkerIcon(location.type, selectedLocation?.id === location.id)}
//                                             onClick={() => handleLocationSelect(location)}
//                                             title={`${location.type === 'checkin' ? 'Check-in' : 'Check-out'} at ${location.time}`}
//                                         />
//                                     ))}
//                                 </GoogleMap>

//                                 {/* Location info overlay */}
//                                 <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-4 max-w-sm">
//                                     <div className="flex items-center gap-2 mb-2">
//                                         <div className={`w-4 h-4 rounded-full ${selectedLocation.type === 'checkin' ? 'bg-green-500' : 'bg-red-500'
//                                             }`}></div>
//                                         <span className="font-medium text-gray-900">
//                                             {selectedLocation.type === 'checkin' ? 'Check-in' : 'Check-out'}: {selectedLocation.time}
//                                         </span>
//                                     </div>
//                                     <p className="text-sm text-gray-600">
//                                         {selectedLocation.address}
//                                     </p>
//                                     <div className="mt-2 text-xs text-gray-500">
//                                         Coordinates: {selectedLocation.coordinates[1].toFixed(6)}, {selectedLocation.coordinates[0].toFixed(6)}
//                                     </div>
//                                 </div>

//                                 {/* View in Google Maps link */}
//                                 <div className="absolute bottom-4 right-4">
//                                     <a
//                                         href={`https://www.google.com/maps?q=${selectedLocation.coordinates[1]},${selectedLocation.coordinates[0]}`}
//                                         target="_blank"
//                                         rel="noopener noreferrer"
//                                         className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium shadow-lg transition-colors"
//                                     >
//                                         View in Google Maps
//                                     </a>
//                                 </div>
//                             </div>
//                         ) : (
//                             <div className="flex items-center justify-center h-full">
//                                 <p className="text-gray-500 text-lg">No location data available</p>
//                             </div>
//                         )}
//                     </div>
//                 </div>
//             </div>
//         </div>
//     )
// }

// export default MapViewModal
