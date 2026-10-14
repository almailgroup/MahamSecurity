"use client";

import { type FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, MapPin, Siren } from "lucide-react";
import { z } from "zod";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sendSosAlert } from "@/actions/sosAction";
import { getOneSite } from "@/actions/siteAction";
import { getProfile } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface Props {
   open: boolean;
   close: () => void;
   t: (key: string) => string;
}

type ResolvedLocation = {
   coordinates: number[];
   address: string;
   country: string;
   city?: string;
   state?: string;
   street?: string;
   zipcode?: string;
};

const getCurrentPosition = (): Promise<{ lat: number; lng: number }> =>
   new Promise((resolve, reject) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
         reject(new Error("unsupported"));
         return;
      }
      navigator.geolocation.getCurrentPosition(
         (position) => {
            resolve({
               lat: position.coords.latitude,
               lng: position.coords.longitude,
            });
         },
         (error) => {
            reject(error);
         },
         { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
   });

const reverseGeocode = async (
   lat: number,
   lng: number
): Promise<Omit<ResolvedLocation, "coordinates">> => {
   const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: "application/json" } }
   );
   if (!response.ok) {
      throw new Error("reverse_geocode_failed");
   }
   const data = await response.json();
   const addr = data?.address || {};
   return {
      address: (data?.display_name || `${lat}, ${lng}`).slice(0, 255),
      country: addr.country || "Unknown",
      city: addr.city || addr.town || addr.village || addr.municipality || undefined,
      state: addr.state || undefined,
      street: [addr.house_number, addr.road].filter(Boolean).join(" ") || undefined,
      zipcode: addr.postcode || undefined,
   };
};

const resolveCurrentLocation = async (): Promise<ResolvedLocation> => {
   const { lat, lng } = await getCurrentPosition();
   const details = await reverseGeocode(lat, lng);
   return {
      coordinates: [lng, lat],
      ...details,
   };
};

const isValidCoordinates = (coords: unknown): coords is number[] => {
   if (!Array.isArray(coords) || coords.length < 2) return false;
   const lng = Number(coords[0]);
   const lat = Number(coords[1]);
   if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
   // Default Mongo Point is [0, 0] — treat as unset.
   if (lng === 0 && lat === 0) return false;
   return true;
};

const locationFromSiteRecord = (site: {
   location?: { coordinates?: number[] };
   address?: {
      fullAddress?: string;
      displayAddress?: string;
      country?: string;
      city?: string;
      state?: string;
      street?: string;
      zipCode?: string;
   };
} | null | undefined): ResolvedLocation => {
   const coords = site?.location?.coordinates;
   if (!isValidCoordinates(coords)) {
      throw new Error("site_location_unavailable");
   }

   const lng = Number(coords[0]);
   const lat = Number(coords[1]);
   const address = site?.address || {};
   return {
      coordinates: [lng, lat],
      address: (address.fullAddress || address.displayAddress || `${lat}, ${lng}`).slice(0, 255),
      country: address.country || "Unknown",
      city: address.city || undefined,
      state: address.state || undefined,
      street: address.street || undefined,
      zipcode: address.zipCode || undefined,
   };
};

/** SM location lives on their user/profile — login store does not keep it; get-site was company-only. */
const resolveSiteManagementFallbackLocation = async (siteId: string): Promise<ResolvedLocation> => {
   const profileResponse = await getProfile();
   if (profileResponse?.status !== 2 && profileResponse?.data) {
      try {
         return locationFromSiteRecord(profileResponse.data);
      } catch {
         // fall through
      }
   }

   if (siteId) {
      const response = await getOneSite(siteId);
      if (response?.status !== 2 && response?.data) {
         return locationFromSiteRecord(response.data);
      }
   }

   throw new Error("site_location_unavailable");
};

const SosSendModal: FC<Props> = ({ open, close, t }) => {
   const queryClient = useQueryClient();
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const isSiteManagement = adminData?.userType === UserType.SITE_MANAGEMENT;
   const siteId = adminData?._id || adminData?.id || "";
   const [btnLoading, setBtnLoading] = useState(false);

   const schema = z.object({
      message: z
         .string()
         .trim()
         .max(255, t("validation.message_too_long") || "Message is too long")
         .optional()
         .or(z.literal("")),
   });

   const { mutateAsync: sendSosAlertApi } = useMutation(
      async (data: {
         address: string;
         country: string;
         city?: string;
         state?: string;
         street?: string;
         zipcode?: string;
         message?: string;
         coordinates: number[];
      }) => sendSosAlert(data),
      {
         onSuccess: (data) => {
            if (data?.status === 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               toast.success(data?.message || t("sos.sos_send_success"));
               handleClose();
               queryClient.invalidateQueries("sos-history-list");
            }
            setBtnLoading(false);
         },
         onError: () => {
            toast.error(t("sos.sos_send_failed"));
            setBtnLoading(false);
         },
      }
   );

   const formik = useFormik({
      enableReinitialize: true,
      initialValues: {
         message: "",
      },
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            let location: ResolvedLocation;
            try {
               location = await resolveCurrentLocation();
            } catch (geoError: any) {
               // Site Management: fall back to the site location saved when the site was added.
               if (isSiteManagement) {
                  try {
                     location = await resolveSiteManagementFallbackLocation(String(siteId));
                     toast.info(
                        t("sos.using_site_location_fallback") ||
                           "Using site management location because browser location is unavailable."
                     );
                  } catch {
                     setBtnLoading(false);
                     toast.error(
                        t("sos.site_location_unavailable") ||
                           "Site location is not available. Please update site location or allow browser location access."
                     );
                     return;
                  }
               } else {
                  setBtnLoading(false);
                  if (geoError?.code === 1 || geoError?.code === geoError?.PERMISSION_DENIED) {
                     toast.error(t("sos.location_permission_required"));
                     return;
                  }
                  if (geoError?.message === "unsupported") {
                     toast.error(t("sos.location_not_supported"));
                     return;
                  }
                  toast.error(t("sos.location_fetch_failed"));
                  return;
               }
            }

            const message = values.message?.trim();
            await sendSosAlertApi({
               address: location.address,
               country: location.country,
               city: location.city,
               state: location.state,
               street: location.street,
               zipcode: location.zipcode,
               coordinates: location.coordinates,
               ...(message ? { message } : {}),
            });
         } catch {
            setBtnLoading(false);
            toast.error(t("sos.location_fetch_failed"));
         }
      },
   });

   const { handleSubmit, getFieldProps, resetForm, setFieldError } = formik;

   const handleClose = () => {
      resetForm();
      close();
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog
         open={open}
         onOpenChange={(v) => {
            if (!v) handleClose();
         }}
      >
         <DialogContent>
            <DialogHeader>
               <DialogTitle className="flex items-center gap-2">
                  <Siren className="h-5 w-5 text-red-500" />
                  {t("sos.send_sos")}
               </DialogTitle>
            </DialogHeader>
            <div className="dialog-body">
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit} className="flex flex-col">
                     <div className="px-6 pt-5 pb-4 space-y-4">
                        <p className="text-sm text-secondary/80 dark:text-white/70">
                           {t("sos.send_sos_hint")}
                        </p>
                        <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-secondary/90 dark:text-white/80">
                           <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                           <span>
                              {isSiteManagement
                                 ? t("sos.location_auto_capture_site") ||
                                   "Your current location will be used when allowed. If location access is denied, the site management location will be used."
                                 : t("sos.location_auto_capture")}
                           </span>
                        </div>
                        <div>
                           <label htmlFor="sos-message" className="block text-sm font-medium mb-2">
                              {t("sos.message")}
                           </label>
                           <Textarea
                              id="sos-message"
                              placeholder={t("sos.enter_message")}
                              rows={3}
                              className="resize-none"
                              {...getFieldProps("message")}
                           />
                           <ErrorMessage name="message" component="span" className="pt-1 text-red-600 text-sm" />
                        </div>
                     </div>
                     <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                           {t("common.cancel") || "Cancel"}
                        </Button>
                        <Button type="submit" variant="danger" disabled={btnLoading}>
                           {btnLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
                           {t("sos.send_sos")}
                        </Button>
                     </DialogFooter>
                  </form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default SosSendModal;
