"use client";

import { getPublicVisitorPass } from "@/actions/visitorAction";
import Loading from "@/components/common/loader";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import { isRtlLanguage } from "@/i18n/settings";
import { useTranslation } from "@/i18n/client";
import {
  Shield,
  Phone,
  MapPin,
  Car,
  Download,
  EyeIcon,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Fingerprint,
  Mail,
  StickyNote,
} from "lucide-react";
import moment from "moment";
import QRCode from "react-qr-code";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";

const IMG_BASE = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const PublicVisitorPassPage = () => {
  const params = useParams() as { lng: string; id: string };
  const { lng, id: passId } = params;
  const { t } = useTranslation(lng, "validations");
  const qrRef = useRef<HTMLDivElement>(null);

  const [imagePreviewModal, setImagePreviewModal] = useState(false);
  const [imagePreviewLink, setImagePreviewLink] = useState<string>("");

  const handleClickImage = (url: string) => { setImagePreviewLink(url); setImagePreviewModal(true); };
  const handleImageModalClose = () => { setImagePreviewLink(""); setImagePreviewModal(false); };

  useEffect(() => {
    document.documentElement.setAttribute("dir", isRtlLanguage(lng) ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", lng);
  }, [lng]);

  const { data: passData, isLoading } = useQuery(
    useMemo(() => ["public-visitor-pass", passId], [passId]),
    async () => {
      if (!passId) return null;
      const response = await getPublicVisitorPass(passId);
      return response?.data?.visitor;
    },
    { enabled: !!passId, refetchOnWindowFocus: false }
  );

  const handleDownloadQR = () => {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) { toast.error("QR Code element not found"); return; }
    try {
      const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" });
      const blobURL = window.URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 512;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, 512, 512);
          ctx.drawImage(img, 0, 0, 512, 512);
          const a = document.createElement("a");
          a.href = canvas.toDataURL("image/png");
          a.download = `visitor-pass-${passData?.visitorPassId || "download"}.png`;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
        }
        window.URL.revokeObjectURL(blobURL);
      };
      img.src = blobURL;
    } catch { toast.error("Failed to download QR code"); }
  };

  /* ─── Loading ─── */
  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loading />
    </div>
  );

  /* ─── Invalid Pass ─── */
  if (!passData) return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="bg-card border rounded-2xl shadow-xl p-10 max-w-sm w-full text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
          <XCircle className="h-8 w-8 text-destructive" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{t("visitor.invalid_pass")}</h1>
        <p className="text-sm text-muted-foreground">{t("visitor.invalid_pass_desc")}</p>
      </div>
    </div>
  );

  /* ─── Helpers ─── */
  const purposeMap: Record<number, string> = {
    1: t("visitor.purpose_visitor"), 2: t("visitor.purpose_meeting"),
    3: t("visitor.purpose_delivery"), 4: t("visitor.purpose_interview"),
    5: t("visitor.purpose_maintenance"), 6: t("visitor.purpose_other"),
  };
  const purposeText = purposeMap[passData.purpose] || t("visitor.purpose_visitor");
  const formattedCheckIn = passData.checkIn ? moment(passData.checkIn).format("DD MMM YYYY, hh:mm A") : "-";
  const formattedCheckOut = passData.checkOut ? moment(passData.checkOut).format("DD MMM YYYY, hh:mm A") : t("visitor.until_checkout");
  const isExpired = passData.checkOut ? moment().isAfter(moment(passData.checkOut)) : false;

  const imgUrl = (raw: string) => raw.startsWith("http") ? raw : `${IMG_BASE}/${raw}`;

  return (
    <>
      <div className="min-h-screen bg-background py-8 px-4 sm:px-6">
        <div className="max-w-md mx-auto space-y-5">

          {/* ── Main card ── */}
          <div className="bg-card border rounded-3xl shadow-xl overflow-hidden">

            {/* ── Header ── */}
            <div className="bg-card border-b border-border px-6 py-5 flex items-center gap-3 relative overflow-hidden">
              {/* decorative circles */}
              <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-primary/5" />
              <div className="absolute -bottom-8 right-10 w-20 h-20 rounded-full bg-primary/5" />

              <div className="bg-primary/10 rounded-xl p-2.5 flex items-center justify-center shrink-0 z-10">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0 z-10">
                <div className="text-base font-extrabold text-foreground tracking-wide">MAHAM</div>
                <div className="text-xs text-muted-foreground font-medium">{t("visitor.digital_access_pass")}</div>
              </div>
              {/* Status badge */}
              <div className={`z-10 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border
                ${isExpired
                  ? "bg-red-100 border-red-300 text-red-600 dark:bg-red-500/20 dark:border-red-400/40 dark:text-red-300"
                  : "bg-green-100 border-green-300 text-green-700 dark:bg-green-500/20 dark:border-green-400/40 dark:text-green-300"
                }`}>
                {isExpired ? <XCircle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                {isExpired ? t("visitor.expired").toUpperCase() : t("visitor.active").toUpperCase()}
              </div>
            </div>

            {/* ── QR section ── */}
            <div className="flex flex-col items-center py-7 px-6 bg-muted/20 border-b border-border gap-4">
              <div className="bg-white p-4 rounded-2xl shadow border border-gray-200">
                <div ref={qrRef}>
                  <QRCode
                    value={passData.visitorPassId || passData._id}
                    size={176}
                    style={{ height: "auto", maxWidth: "100%", width: "100%", display: "block" }}
                    viewBox="0 0 256 256"
                    bgColor="#ffffff"
                    fgColor="#000000"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-center">{t("visitor.present_qr_hint")}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadQR}
                className="flex items-center gap-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {t("visitor.download_qr")}
              </Button>
            </div>

            {/* ── Visitor identity ── */}
            <div className="flex flex-col items-center pt-6 pb-2 px-6 text-center gap-2">
              {/* Pass ID chip */}
              <div className="flex items-center gap-1.5 bg-muted/50 border border-border rounded-full px-4 py-1">
                <Fingerprint className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono text-sm font-bold text-foreground tracking-widest">
                  {passData.visitorPassId || "-"}
                </span>
              </div>
              <h1 className="text-2xl font-black text-foreground tracking-tight">{passData.name}</h1>
              {passData.email ? (
                <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="break-all">{passData.email}</span>
                </div>
              ) : null}
              <span className="text-xs font-semibold text-primary bg-primary/10 border border-primary/20 rounded-full px-3 py-0.5 uppercase tracking-wide">
                {purposeText}
              </span>
            </div>

            {/* ── Info rows ── */}
            <div className="px-5 pt-4 pb-6 space-y-2">
              {/* Container */}
              <div className="rounded-2xl border border-border overflow-hidden divide-y divide-border">
                {/* Site */}
                <InfoRow
                  icon={<MapPin className="h-4 w-4 text-primary" />}
                  label={t("visitor.site_location")}
                  value={passData.site?.name || "-"}
                />
                {/* Visit window */}
                <InfoRow
                  icon={<CalendarDays className="h-4 w-4 text-primary" />}
                  label={t("visitor.visit_window")}
                  value={
                    <div>
                      <div className="text-sm font-bold text-foreground">{formattedCheckIn}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 font-medium">→ {formattedCheckOut}</div>
                    </div>
                  }
                />
                {/* Mobile */}
                <InfoRow
                  icon={<Phone className="h-4 w-4 text-primary" />}
                  label={t("visitor.contact_mobile")}
                  value={passData.mobile || "-"}
                />
                {/* Guard notes */}
                {passData.notes ? (
                  <InfoRow
                    icon={<StickyNote className="h-4 w-4 text-primary" />}
                    label={t("visitor.notes") || "Notes"}
                    value={
                      <div className="text-sm font-medium text-foreground whitespace-pre-wrap break-words">
                        {passData.notes}
                      </div>
                    }
                  />
                ) : null}
              </div>

              {/* ── Vehicles ── */}
              {passData.vehicles && passData.vehicles.length > 0 && (
                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-3">
                    <Car className="h-4 w-4 text-primary" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                      {t("visitor.registered_vehicles")}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {passData.vehicles.map((v: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 bg-muted/30 border border-border rounded-2xl p-3">
                        {/* Thumbnail */}
                        {v.vehicleImage?.fileUrl ? (
                          <div
                            className="group relative w-14 h-14 rounded-xl overflow-hidden border border-border shrink-0 cursor-pointer"
                            onClick={() => handleClickImage(imgUrl(v.vehicleImage.fileUrl))}
                          >
                            <img
                              src={imgUrl(v.vehicleImage.fileUrl)}
                              alt={`Vehicle ${v.vehicleNo}`}
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-all duration-200 flex items-center justify-center">
                              <EyeIcon className="h-4 w-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </div>
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-muted border border-dashed border-border flex items-center justify-center shrink-0">
                            <Car className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">
                            {t("visitor.vehicle_num").replace("{{number}}", String(i + 1))}
                          </div>
                          <div className="font-black text-base text-foreground font-mono tracking-widest">
                            {v.vehicleNo}
                          </div>
                        </div>
                        <span className="text-xs font-bold font-mono text-foreground bg-muted border border-border rounded-lg px-2.5 py-1 shrink-0">
                          {v.vehicleNo}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-muted-foreground">
            {t("visitor.powered_by")} &copy; {new Date().getFullYear()} {t("visitor.all_rights_reserved")}
          </p>
        </div>
      </div>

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

/* ─── Reusable row ─── */
const InfoRow = ({
  icon, label, value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex items-start gap-3 px-4 py-3 bg-card">
    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{label}</div>
      {typeof value === "string"
        ? <div className="text-sm font-bold text-foreground">{value}</div>
        : value}
    </div>
  </div>
);

export default PublicVisitorPassPage;
