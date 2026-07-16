"use client";
import { visitor, getVisitorScanHistory, getVisitorDetails } from "@/actions/visitorAction";
import { FC, useRef, useState } from "react";
import { User, Phone, Mail, CreditCard, Shield, Car, MapPin, Clock, Calendar, Download, EyeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useQuery } from "react-query";
import Loading from "@/components/common/loader";
import QRCode from "react-qr-code";
import { toast } from "react-toastify";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
   open: boolean;
   close: () => void;
   editData: visitor | null;
   t: (key: string) => string;
}

const VisitorModel: FC<Props> = ({ open, close, editData, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;

   const [imagePreviewModal, setImagePreviewModal] = useState(false);
   const [imagePreviewLink, setImagePreviewLink] = useState<string>("");

   const handleClickImage = (imageUrl: string) => {
      setImagePreviewLink(imageUrl);
      setImagePreviewModal(true);
   };

   const handleImageModalClose = () => {
      setImagePreviewLink("");
      setImagePreviewModal(false);
   };

   const getPurposeText = (purpose: number) => {
      const purposeMap: Record<number, string> = {
         1: t("visitor.purpose_visitor"),
         2: t("visitor.purpose_meeting"),
         3: t("visitor.purpose_delivery"),
         4: t("visitor.purpose_interview"),
         5: t("visitor.purpose_maintenance"),
         6: t("visitor.purpose_other"),
      };
      return purposeMap[purpose] || "-";
   };

   // Fetch visitor scan history
   const { data: historyData, isLoading: isHistoryLoading } = useQuery(
      ["visitor-scan-history", editData?._id],
      async () => {
         if (!editData?._id) return null;
         const res = await getVisitorScanHistory(editData._id);
         return res?.data;
      },
      {
         enabled: !!editData?._id && open,
         refetchOnWindowFocus: false,
      }
   );

   // Fetch full visitor details (to populate image fileUrls)
   const { data: detailData, isLoading: isDetailsLoading } = useQuery(
      ["visitor-details", editData?._id],
      async () => {
         if (!editData?._id) return null;
         const res = await getVisitorDetails(editData._id);
         return res?.data?.visitor;
      },
      {
         enabled: !!editData?._id && open,
         refetchOnWindowFocus: false,
      }
   );

   const visitorData = detailData || editData;
   const movementHistory = historyData?.movementHistory || [];

   useHeadlessDialogEscapeClose(open, close);

   const qrRef = useRef<HTMLDivElement>(null);

   const handleDownloadQR = () => {
      const svgElement = qrRef.current?.querySelector("svg");
      if (!svgElement) {
         toast.error("QR Code element not found");
         return;
      }

      try {
         const svgString = new XMLSerializer().serializeToString(svgElement);
         const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
         const URL = window.URL || window.webkitURL || window;
         const blobURL = URL.createObjectURL(svgBlob);

         const image = new Image();
         image.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = 512;
            canvas.height = 512;
            const context = canvas.getContext("2d");
            if (context) {
               context.fillStyle = "#FFFFFF";
               context.fillRect(0, 0, canvas.width, canvas.height);
               context.drawImage(image, 0, 0, 512, 512);
               const pngURL = canvas.toDataURL("image/png");

               const downloadLink = document.createElement("a");
               downloadLink.href = pngURL;
               downloadLink.download = `visitor-pass-${visitorData?.visitorPassId || "download"}.png`;
               document.body.appendChild(downloadLink);
               downloadLink.click();
               document.body.removeChild(downloadLink);
            }
            URL.revokeObjectURL(blobURL);
         };
         image.src = blobURL;
      } catch (error) {
         console.error("Error downloading QR code:", error);
         toast.error("Failed to download QR code");
      }
   };
   return (
      <>
         <Dialog open={open} onOpenChange={v => { if (!v) close(); }}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto custom-scrollbar p-6">
               <DialogHeader className="border-b pb-4 mb-4">
                  <div className="flex justify-between items-center">
                     <DialogTitle className="text-xl font-bold flex items-center gap-2">
                        <Shield className="h-5 w-5 text-primary" />
                        {t("visitor.visitor_details")}
                     </DialogTitle>
                  </div>
               </DialogHeader>

               <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  {/* Left Column: Personal & Verification Info */}
                  <div className="md:col-span-8 space-y-6">
                     <div className="bg-card border rounded-lg p-5 space-y-4">
                        <h3 className="text-base font-semibold border-b pb-2 text-foreground flex items-center gap-2">
                           <User className="h-4 w-4 text-primary" />
                           {t("visitor.visitor_profile_info")}
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.visitor_name")}</div>
                              <div className="text-sm font-semibold">
                                 {visitorData?.name ?? "-"}
                              </div>
                           </div>

                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.pass_id")}</div>
                              <div className="text-sm font-semibold">
                                 {visitorData?.visitorPassId ? (
                                    <Badge variant="lightPrimary" className="font-mono text-xs px-2.5 py-1 font-bold text-primary">
                                       {visitorData.visitorPassId}
                                    </Badge>
                                 ) : (
                                    "-"
                                 )}
                              </div>
                           </div>

                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.visitor_mobile")}</div>
                              <div className="text-sm flex items-center gap-1.5">
                                 <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                                 {visitorData?.mobile ?? "-"}
                              </div>
                           </div>

                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.email_address")}</div>
                              <div className="text-sm flex items-center gap-1.5">
                                 <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                                 {visitorData?.email ?? "-"}
                              </div>
                           </div>

                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.purpose")}</div>
                              <div className="text-sm font-medium">
                                 {visitorData?.purpose !== undefined ? getPurposeText(visitorData.purpose) : "-"}
                              </div>
                           </div>

                           <div>
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.registered_by")}</div>
                              <div className="text-sm text-muted-foreground">
                                 {visitorData?.guard?.name ?? "-"}
                              </div>
                           </div>
                        </div>

                        {visitorData?.notes && (
                           <div className="pt-2 border-t mt-2">
                              <div className="text-xs text-muted font-medium mb-1">{t("visitor.notes")}</div>
                              <div className="text-sm bg-muted/30 p-2.5 rounded-md italic text-muted-foreground">
                                 {visitorData.notes}
                              </div>
                           </div>
                        )}
                     </div>

                     {/* Civil ID / Passport Document Image */}
                     <div className="bg-card border rounded-lg p-5 space-y-4">
                        <h3 className="text-base font-semibold border-b pb-2 text-foreground flex items-center gap-2">
                           <CreditCard className="h-4 w-4 text-primary" />
                           {t("visitor.identity_verification")}
                        </h3>

                        <div className="flex flex-col gap-6">
                           {isDetailsLoading ? (
                              <div className="flex justify-center py-4"><Loading /></div>
                           ) : (
                              <>
                                 {/* Group 1: Civil ID Group */}
                                 {((visitorData?.civilId && visitorData.civilId !== "-") ||
                                   (visitorData?.civilIdImages && visitorData.civilIdImages.length > 0)) && (
                                    <div className="border rounded-md p-4 bg-muted/10 space-y-4">
                                       <div className="font-semibold text-sm text-foreground flex items-center gap-1.5 border-b pb-2">
                                          <CreditCard className="h-4 w-4 text-primary" />
                                          {t("visitor.civil_id_doc")}
                                       </div>
                                       {visitorData?.civilId && visitorData.civilId !== "-" && (
                                          <div>
                                             <div className="text-xs text-muted font-medium mb-1">{t("visitor.civil_id")}</div>
                                             <div className="text-sm font-semibold flex items-center gap-1.5">
                                                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                                                {visitorData.civilId}
                                             </div>
                                          </div>
                                       )}
                                       {visitorData?.civilIdImages && visitorData.civilIdImages.length > 0 && (
                                          <div>
                                             <div className="text-xs text-muted font-medium mb-2">{t("visitor.civil_id_images")}</div>
                                             <div className="flex flex-wrap gap-3">
                                                {visitorData.civilIdImages.map((doc: any, idx: number) => {
                                                   const imgUrl = doc.fileId?.fileUrl || doc.fileUrl;
                                                   if (!imgUrl) return null;
                                                   return (
                                                      <div key={idx} className="group relative cursor-pointer w-40 shrink-0">
                                                         <div
                                                            className="aspect-square bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center relative"
                                                            onClick={() => {
                                                               const fullUrl = imgUrl.startsWith("http") ? imgUrl : `${BASE_URL}/${imgUrl}`;
                                                               handleClickImage(fullUrl);
                                                            }}
                                                         >
                                                            <img
                                                               src={imgUrl.startsWith("http") ? imgUrl : `${BASE_URL}/${imgUrl}`}
                                                               alt={`Civil ID ${idx + 1}`}
                                                               className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                            />
                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                               <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                  <div className="bg-white rounded-full p-2 shadow-lg">
                                                                     <EyeIcon className="h-5 w-5 text-gray-600" />
                                                                  </div>
                                                               </div>
                                                            </div>
                                                         </div>
                                                      </div>
                                                   );
                                                })}
                                             </div>
                                          </div>
                                       )}
                                    </div>
                                 )}

                                 {/* Group 2: Passport Group */}
                                 {((visitorData?.passportNumber && visitorData.passportNumber !== "-") ||
                                   (visitorData?.passportImages && visitorData.passportImages.length > 0)) && (
                                    <div className="border rounded-md p-4 bg-muted/10 space-y-4">
                                       <div className="font-semibold text-sm text-foreground flex items-center gap-1.5 border-b pb-2">
                                          <CreditCard className="h-4 w-4 text-primary" />
                                          {t("visitor.passport_id_doc")}
                                       </div>
                                       {visitorData?.passportNumber && visitorData.passportNumber !== "-" && (
                                          <div>
                                             <div className="text-xs text-muted font-medium mb-1">{t("visitor.passport_number")}</div>
                                             <div className="text-sm font-semibold flex items-center gap-1.5">
                                                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                                                {visitorData.passportNumber}
                                             </div>
                                          </div>
                                       )}
                                       {visitorData?.passportImages && visitorData.passportImages.length > 0 && (
                                          <div>
                                             <div className="text-xs text-muted font-medium mb-2">{t("visitor.passport_images")}</div>
                                             <div className="flex flex-wrap gap-3">
                                                {visitorData.passportImages.map((doc: any, idx: number) => {
                                                   const imgUrl = doc.fileId?.fileUrl || doc.fileUrl;
                                                   if (!imgUrl) return null;
                                                   return (
                                                      <div key={idx} className="group relative cursor-pointer w-40 shrink-0">
                                                         <div
                                                            className="aspect-square bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center relative"
                                                            onClick={() => {
                                                               const fullUrl = imgUrl.startsWith("http") ? imgUrl : `${BASE_URL}/${imgUrl}`;
                                                               handleClickImage(fullUrl);
                                                            }}
                                                         >
                                                            <img
                                                               src={imgUrl.startsWith("http") ? imgUrl : `${BASE_URL}/${imgUrl}`}
                                                               alt={`Passport ${idx + 1}`}
                                                               className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                            />
                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                               <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                  <div className="bg-white rounded-full p-2 shadow-lg">
                                                                     <EyeIcon className="h-5 w-5 text-gray-600" />
                                                                  </div>
                                                               </div>
                                                            </div>
                                                         </div>
                                                      </div>
                                                   );
                                                })}
                                             </div>
                                          </div>
                                       )}
                                    </div>
                                 )}

                                 {/* Fallback if absolutely neither exists */}
                                 {(!visitorData?.civilId || visitorData.civilId === "-") &&
                                  (!visitorData?.civilIdImages || visitorData.civilIdImages.length === 0) &&
                                  (!visitorData?.passportNumber || visitorData.passportNumber === "-") &&
                                  (!visitorData?.passportImages || visitorData.passportImages.length === 0) && (
                                     <div className="text-sm text-muted-foreground italic py-2">{t("visitor.no_civil_id_img")}</div>
                                  )}
                              </>
                           )}
                        </div>
                     </div>

                     {/* Vehicle Information */}
                     <div className="bg-card border rounded-lg p-5 space-y-4">
                        <h3 className="text-base font-semibold border-b pb-2 text-foreground flex items-center gap-2">
                           <Car className="h-4 w-4 text-primary" />
                           {t("visitor.vehicle_details")}
                        </h3>
                        {isDetailsLoading ? (
                           <div className="flex justify-center py-4"><Loading /></div>
                        ) : visitorData?.vehicles && visitorData.vehicles.length > 0 ? (
                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {visitorData.vehicles.map((vehicle: any, idx: number) => (
                                 <div key={idx} className="border rounded-md p-3 bg-muted/10 space-y-2">
                                    <div className="flex justify-between items-center">
                                       <span className="text-xs font-semibold text-muted-foreground">{t("visitor.vehicle_num").replace("{{number}}", String(idx + 1))}</span>
                                       <Badge variant="lightPrimary" className="font-mono text-sm px-2.5 py-1 font-bold text-primary border border-primary/20">
                                          {vehicle.vehicleNo}
                                       </Badge>
                                    </div>
                                    {vehicle.vehicleImage?.fileUrl ? (
                                       <div className="group relative cursor-pointer w-24 mt-2">
                                          <div
                                             className="aspect-square bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center relative"
                                             onClick={() => {
                                                const imgUrl = vehicle.vehicleImage.fileUrl.startsWith("http") ? vehicle.vehicleImage.fileUrl : `${BASE_URL}/${vehicle.vehicleImage.fileUrl}`;
                                                handleClickImage(imgUrl);
                                             }}
                                          >
                                             <img
                                                src={vehicle.vehicleImage.fileUrl.startsWith("http") ? vehicle.vehicleImage.fileUrl : `${BASE_URL}/${vehicle.vehicleImage.fileUrl}`}
                                                alt={`Vehicle Plate ${vehicle.vehicleNo}`}
                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                             />
                                             <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                   <div className="bg-white rounded-full p-1.5 shadow-lg">
                                                      <EyeIcon className="h-4 w-4 text-gray-600" />
                                                   </div>
                                                </div>
                                             </div>
                                          </div>
                                       </div>
                                    ) : (
                                       <div className="text-xs text-muted-foreground italic pt-1">{t("visitor.no_vehicle_img")}</div>
                                    )}
                                 </div>
                              ))}
                           </div>
                        ) : (
                           <div className="text-sm text-muted-foreground italic py-2">{t("visitor.no_vehicles_registered")}</div>
                        )}
                     </div>
                  </div>

                  {/* Right Column: QR Code & Status */}
                  <div className="md:col-span-4 space-y-6">
                     {/* Digital pass QR Code */}
                     <div className="bg-gradient-to-br from-primary/10 to-primary/5 border rounded-lg p-5 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="text-sm font-bold text-foreground uppercase tracking-wider">{t("visitor.visitor_digital_pass")}</div>

                        <div ref={qrRef} className="bg-white p-3 rounded-xl shadow-md border border-gray-200 flex items-center justify-center">
                           <QRCode
                              value={visitorData?.visitorPassId || visitorData?._id || ""}
                              size={180}
                              style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                              viewBox="0 0 256 256"
                              bgColor="#ffffff"
                              fgColor="#000000"
                           />
                        </div>

                        <Button
                           type="button"
                           size="sm"
                           variant="outline"
                           onClick={handleDownloadQR}
                           className="flex items-center gap-2 text-xs"
                        >
                           <Download className="w-3.5 h-3.5" />
                           {t("visitor.download_qr")}
                        </Button>

                        <div className="font-mono text-sm font-bold text-primary bg-background border px-3.5 py-1.5 rounded-full shadow-sm">
                           {visitorData?.visitorPassId || "-"}
                        </div>

                        <p className="text-xs text-muted-foreground px-2">
                           {t("visitor.qr_code_scan_hint")}
                        </p>
                     </div>

                     {/* Visit Timing & Status Card */}
                     <div className="bg-card border rounded-lg p-4 space-y-3">
                        <h4 className="text-sm font-semibold border-b pb-1 text-foreground flex items-center gap-1.5">
                           <Clock className="h-4 w-4 text-primary" />
                           {t("visitor.visit_schedule")}
                        </h4>
                        <div className="space-y-2">
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-muted-foreground">{t("visitor.check_in")}</span>
                              <span className="font-semibold text-foreground">
                                 {formatDateInTimezone(visitorData?.checkIn, companyTimezone, "DD-MM-YYYY, hh:mm A")}
                              </span>
                           </div>
                           {visitorData?.checkOut && (
                              <div className="flex justify-between items-center text-xs">
                                 <span className="text-muted-foreground">{t("visitor.check_out")}</span>
                                 <span className="font-semibold text-foreground">
                                    {formatDateInTimezone(visitorData.checkOut, companyTimezone, "DD-MM-YYYY, hh:mm A")}
                                 </span>
                              </div>
                           )}
                           <div className="flex justify-between items-center text-xs pt-1.5 border-t">
                              <span className="text-muted-foreground">{t("visitor.tracking_status")}</span>
                              <div>
                                 {visitorData?.checkIn && visitorData?.checkOut ? (
                                    <Badge variant="lightSuccess">{t("visitor.completed")}</Badge>
                                 ) : visitorData?.checkIn ? (
                                    <Badge variant="lightWarning">{t("visitor.in_progress")}</Badge>
                                 ) : (
                                    <Badge variant="lightDanger">{t("visitor.not_started")}</Badge>
                                 )}
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>

               {/* Bottom Timeline Section: Live Movement Tracking History */}
               <div className="mt-8 pt-6 border-t">
                  <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
                     <MapPin className="h-5 w-5 text-primary" />
                     {t("visitor.live_tracking_history")}
                  </h3>

                  {isHistoryLoading ? (
                     <div className="flex justify-center p-6"><Loading /></div>
                  ) : movementHistory.length === 0 ? (
                     <div className="text-sm text-center text-muted-foreground bg-muted/20 py-8 rounded-lg border border-dashed">
                        {t("visitor.no_scan_events")}
                     </div>
                  ) : (
                     <div className="space-y-3">
                        {movementHistory.map((scan: any, idx: number) => (
                           <div key={idx} className="flex items-start gap-3">
                              {/* Dot + Connector Column */}
                               <div className="flex flex-col items-center shrink-0 pt-3">
                                  <div className="bg-primary text-white rounded-full p-1.5 border-4 border-background shadow flex items-center justify-center z-10">
                                     <MapPin className="h-3 w-3" />
                                  </div>
                                  {idx < movementHistory.length - 1 && (
                                     <div className="w-0.5 bg-primary/20 mt-1" style={{ minHeight: '2rem' }} />
                                  )}
                               </div>

                              {/* Card */}
                              <div className="bg-card border rounded-lg p-4 hover:shadow-sm transition-shadow flex-1">
                                 <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                       <div className="font-semibold text-sm flex items-center gap-1.5">
                                          <span>{t("visitor.checkpoint_location")}</span>
                                          <span className="text-primary font-bold">{scan.location}</span>
                                       </div>
                                       <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                                          <User className="h-3 w-3" />
                                          <span>{t("visitor.scanned_by")}</span>
                                          <span className="font-medium text-foreground">
                                             {scan.scannedBy?.name}{/*  ({scan.scannedBy?.userType}) */}
                                          </span>
                                       </div>
                                    </div>
                                    <div className="text-xs font-mono bg-muted/40 px-2.5 py-1 rounded text-muted-foreground flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap">
                                       <Calendar className="h-3.5 w-3.5 shrink-0" />
                                       {formatDateInTimezone(scan.createdAt, companyTimezone, "DD-MM-YYYY, hh:mm:ss A")}
                                    </div>
                                 </div>
                              </div>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            </DialogContent>
         </Dialog>
         {imagePreviewModal && (
            <ImagePreviewModal
               modalOpen={imagePreviewModal}
               modelClose={handleImageModalClose}
               imagePreview={imagePreviewLink}
            />
         )}
      </>
   );
};

export default VisitorModel;
