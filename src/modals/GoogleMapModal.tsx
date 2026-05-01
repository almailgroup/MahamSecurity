import IconRoundClose from "@/components/icons/IconRoundClose";
import { Button } from "@/components/ui/button";
import { Dialog, Transition } from "@headlessui/react";
import { Autocomplete, GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { Libraries } from "@react-google-maps/api/dist/utils/make-load-script-url";
import { FC, Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface GoogleMapModalProps {
   open: boolean;
   userProfileData?: any;
   locationData: any;
   close: () => void;
   handleClickLocationData: (data?: any) => void;
   isDisable?: boolean | false;
}

interface MarkerType {
   id: number;
   name: string;
   position: {
      lat: number;
      lng: number;
   };
   address?: string;
   placeDetails?: {
      streetNumber?: string;
      street?: string;
      city?: string;
      state?: string;
      country?: string;
      postalCode?: string;
      formattedAddress?: string;
   };
}

const libraries: Libraries = ["places"];
let defaultPosition = { lat: 51.51485202375187, lng: -0.1235565528710636 };

const GoogleMapModal: FC<GoogleMapModalProps> = ({
   open,
   close,
   handleClickLocationData,
   userProfileData,
   locationData,
   isDisable,
}) => {
   const containerStyle = {
      width: "100%",
      height: "600px",
   };

   const [map, setMap] = useState<google.maps.Map | null>(null);
   const [autocomplete, setAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
   const geocoderRef = useRef<google.maps.Geocoder | null>(null);
   const searchInputRef = useRef<HTMLInputElement>(null);

   const [markerPosition, setMarkerPosition] = useState<google.maps.LatLngLiteral>(defaultPosition);

   const { isLoaded } = useJsApiLoader({
      id: "google-map-script",
      googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!,
      libraries,
   });

   useHeadlessDialogEscapeClose(open, close);

   useEffect(() => {
      if (open) {
         if (locationData) {
            setMarkerPosition({
               lat: locationData?.markerPosition?.lat,
               lng: locationData?.markerPosition?.lng,
            });
         } else if (userProfileData?.location?.coordinates[1] && userProfileData?.location?.coordinates[0]) {
            setMarkerPosition({
               lat: userProfileData?.location?.coordinates[1],
               lng: userProfileData?.location?.coordinates[0],
            });
            getAddressDetails({
               lat: userProfileData?.location?.coordinates[1],
               lng: userProfileData?.location?.coordinates[0],
            });
         } else {
            setMarkerPosition(defaultPosition);
            getAddressDetails(defaultPosition);
         }
      }
   }, [userProfileData, locationData, open]);

   const getAddressDetails = async (position: { lat: number; lng: number }) => {
      if (!geocoderRef.current) {
         geocoderRef.current = new google.maps.Geocoder();
      }

      try {
         const response = await geocoderRef.current.geocode({
            location: position,
         });
         if (response.results[0]) {
            const result = response.results[0];
            const addressComponents = result.address_components;

            const details: MarkerType["placeDetails"] = {
               formattedAddress: result.formatted_address,
            };

            if (searchInputRef.current) {
               searchInputRef.current.value = result.formatted_address;
            }

            addressComponents.forEach((component) => {
               const types = component.types;
               if (types.includes("street_number")) {
                  details.streetNumber = component.long_name;
               }
               if (types.includes("route")) {
                  details.street = component.long_name;
               }
               if (types.includes("locality")) {
                  details.city = component.long_name;
               }
               if (types.includes("administrative_area_level_1")) {
                  details.state = component.long_name;
               }
               if (types.includes("country")) {
                  details.country = component.long_name;
               }
               if (types.includes("postal_code")) {
                  details.postalCode = component.long_name;
               }
            });

            return details;
         }
      } catch (error) { }
      return null;
   };

   const onLoad = useCallback(
      (mapInstance: google.maps.Map) => {
         setMap(mapInstance);
      },
      [markerPosition]
   );

   const handleMapClick = async (event: google.maps.MapMouseEvent) => {
      if (!isDisable) {
         if (!event.latLng) return;

         const position = {
            lat: event.latLng.lat(),
            lng: event.latLng.lng(),
         };

         setMarkerPosition(position);
      }
   };

   const handleTakeAddress = () => {
      const { lat, lng } = markerPosition;

      const geocoder = new google.maps.Geocoder();

      geocoder.geocode({ location: { lat, lng } }, (results: any, status) => {
         if (status === "OK" && results[0]) {
            // const address = results[0].formatted_address;
            // const addressss = results.find((res:any) => !res.plus_code)?.formatted_address || results[0].formatted_address;
            // const addressss1 = results.find((res:any) => !res.plus_code) || results[0];
            const resultData =
               results.find((res: any) => res.formatted_address && !res.formatted_address.match(/(\+|\d{4}\+.{2})/)) ||
               results[0];
            const address = resultData?.formatted_address;

            let country = "";
            let state = "";
            let city = "";
            let street = "";
            let streetNumber = "";
            let zipCode = "";
            let locality = "";
            let address1 = "";
            for (const res of results) {
               const addresses = res?.address_components;
               for (const add of addresses) {
                  if (add.types.includes("country")) {
                     country = add.long_name;
                  }
                  if (add.types.includes("administrative_area_level_1")) {
                     state = add.long_name;
                  }
                  if (add.types.includes("administrative_area_level_2")) {
                     city = add.long_name;
                  }
                  if (add.types.includes("locality")) {
                     locality = add.long_name;
                  }
                  if (add.types.includes("route")) {
                     street = add.long_name;
                  }
                  if (add.types.includes("street_number")) {
                     streetNumber = add.long_name;
                  }
                  if (add.types.includes("postal_code")) {
                     zipCode = add.long_name;
                  }
               }
            }
            address1 = `${streetNumber} ${street}`.trim();

            handleClickLocationData({
               locationDetails: { country, state, city, street, zipCode, locality, address1 },
               formattedAdd: address,
               markerPosition,
            });
            close();
         } else {
         }
      });
   };

   const onPlaceSelected = async () => {
      if (autocomplete) {
         const place = autocomplete.getPlace();

         if (place.geometry && place.geometry.location) {
            if (map) {
               map.panTo(place.geometry.location);
               map.setZoom(15);
            }

            const position = {
               lat: place.geometry.location.lat(),
               lng: place.geometry.location.lng(),
            };

            setMarkerPosition(position);
         }
      }
   };

   const handleMarkerClick = async (marker: any) => {
      if (!marker.placeDetails) {
         const placeDetails = await getAddressDetails(marker.position);
         const updatedMarker = { ...marker, placeDetails };

         if (searchInputRef.current && placeDetails?.formattedAddress) {
            searchInputRef.current.value = placeDetails.formattedAddress;
         }
      } else {
         if (searchInputRef.current && marker.placeDetails?.formattedAddress) {
            searchInputRef.current.value = marker.placeDetails.formattedAddress;
         }
      }

      if (map) {
         map.panTo(marker.position);
      }
   };

   // if (!isLoaded) return <div>Loading...</div>;

   return (
      <Transition appear show={open} as={Fragment}>
         <Dialog as="div" className="relative z-[99]" onClose={() => {}}>
            <Transition.Child
               as={Fragment}
               enter="ease-out duration-300"
               enterFrom="opacity-0"
               enterTo="opacity-100"
               leave="ease-in duration-200"
               leaveFrom="opacity-100"
               leaveTo="opacity-0"
            >
               <div className="fixed inset-0 bg-black/70" />
            </Transition.Child>
            <div className="fixed inset-0 overflow-y-auto">
               <div className="flex min-h-full items-center justify-center p-4">
                  <Transition.Child
                     as={Fragment}
                     enter="ease-out duration-300"
                     enterFrom="opacity-0 scale-95"
                     enterTo="opacity-100 scale-100"
                     leave="ease-in duration-200"
                     leaveFrom="opacity-100 scale-100"
                     leaveTo="opacity-0 scale-95"
                  >
                     <Dialog.Panel className="w-full max-w-7xl transform rounded-[20px] bg-white shadow-xl transition-all overflow-hidden">
                        <div className="dialog-content">
                           <div className="dialog-header flex items-center justify-start p-4 border-b">
                              <h5 className="text-base font-semibold">{!isDisable ? "Choose Location" : "Location"}</h5>
                              <span className="close cursor-pointer absolute top-5 end-6" onClick={close}>
                                 <IconRoundClose className="h-6 w-6 text-black" />
                              </span>
                           </div>
                           <div className="dialog-body">
                              <GoogleMap
                                 mapContainerStyle={containerStyle}
                                 center={markerPosition}
                                 zoom={12}
                                 onLoad={onLoad}
                                 onClick={handleMapClick}
                                 options={{
                                    mapTypeControl: false,
                                    streetViewControl: false,
                                    rotateControl: false,
                                    fullscreenControl: false,
                                    disableDefaultUI: true,
                                    clickableIcons: false,

                                    gestureHandling: "greedy",
                                    styles: [
                                       {
                                          featureType: "poi.business",
                                          elementType: "labels",
                                          stylers: [
                                             {
                                                visibility: "off",
                                             },
                                          ],
                                       },
                                    ],
                                 }}
                              >
                                 {!isDisable && (
                                    <Autocomplete onLoad={setAutocomplete} onPlaceChanged={onPlaceSelected}>
                                       <input
                                          ref={searchInputRef}
                                          type="text"
                                          placeholder="Search location"
                                          className="relative p-0 mt-2 ml-2 z-40 bg-white outline-none text-xs font-medium w-[350px] px-4 py-3 rounded-md border-slate-500"
                                       />
                                    </Autocomplete>
                                 )}
                                 <Marker
                                    position={markerPosition}
                                    onClick={() =>
                                       handleMarkerClick({
                                          position: {
                                             lat: markerPosition?.lat,
                                             lng: markerPosition?.lng,
                                          },
                                       })
                                    }
                                 />
                                 {/* {selectedMarker && (
                        <InfoWindow
                          position={selectedMarker.position}
                          onCloseClick={() => setSelectedMarker(null)}
                        >
                          <div className="p-4 max-w-sm">
                            <h3 className="font-bold text-lg mb-2">{selectedMarker.name}</h3>
                            {selectedMarker.placeDetails && (
                              <div className="space-y-2">
                                <p className="font-medium">Full Address:</p>
                                <p className="text-gray-600">{selectedMarker.placeDetails.formattedAddress}</p>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  {selectedMarker.placeDetails.streetNumber && selectedMarker.placeDetails.street && (
                                    <div>
                                      <p className="font-medium">Street:</p>
                                      <p className="text-gray-600">
                                        {selectedMarker.placeDetails.streetNumber} {selectedMarker.placeDetails.street}
                                      </p>
                                    </div>
                                  )}
                                  {selectedMarker.placeDetails.city && (
                                    <div>
                                      <p className="font-medium">City:</p>
                                      <p className="text-gray-600">{selectedMarker.placeDetails.city}</p>
                                    </div>
                                  )}
                                  {selectedMarker.placeDetails.state && (
                                    <div>
                                      <p className="font-medium">State:</p>
                                      <p className="text-gray-600">{selectedMarker.placeDetails.state}</p>
                                    </div>
                                  )}
                                  {selectedMarker.placeDetails.country && (
                                    <div>
                                      <p className="font-medium">Country:</p>
                                      <p className="text-gray-600">{selectedMarker.placeDetails.country}</p>
                                    </div>
                                  )}
                                  {selectedMarker.placeDetails.postalCode && (
                                    <div>
                                      <p className="font-medium">Postal Code:</p>
                                      <p className="text-gray-600">{selectedMarker.placeDetails.postalCode}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                            <div className="mt-4">
                              <p className="font-medium">Coordinates:</p>
                              <p className="text-gray-600">
                                Lat: {selectedMarker.position.lat.toFixed(6)}<br />
                                Lng: {selectedMarker.position.lng.toFixed(6)}
                              </p>
                            </div>
                          </div>
                        </InfoWindow>
                      )} */}
                              </GoogleMap>
                              {!isDisable && (
                                 <div className="dialog-footer flex items-center justify-center p-4 border-t">
                                    <Button onClick={handleTakeAddress}>Take My Address</Button>
                                 </div>
                              )}
                           </div>
                        </div>
                     </Dialog.Panel>
                  </Transition.Child>
               </div>
            </div>
         </Dialog>
      </Transition>
   );
};

export default GoogleMapModal;
