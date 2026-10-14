"use client";

import { useState } from "react";
import Image from "next/image";
import { EyeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

type Person = { _id?: string; name?: string; userType?: number };

export type PeerVerificationViewRow = {
  _id: string;
  status: number;
  failureReason?: number | null;
  photoUrl?: string | null;
  submitNote?: string | null;
  capturedAt?: string | null;
  deadlineAt?: string;
  createdAt?: string;
  reviewNote?: string | null;
  guard?: Person;
  assignedBy?: Person;
  colleague?: Person | null;
  assignedColleagues?: Person[];
  site?: Person;
};

type Props = {
  open: boolean;
  onClose: () => void;
  row: PeerVerificationViewRow | null;
  imageUrl?: string;
  timezone: string;
  statusLabel: string;
  statusVariant: "success" | "danger" | "secondary";
  reasonLabel?: string;
  t: (key: string, options?: Record<string, unknown>) => string;
};

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex min-w-0 gap-3">
    <div className="w-2/5 shrink-0 text-sm font-medium text-muted">{label}</div>
    <div className="min-w-0 flex-1 break-words text-sm text-foreground">{value || "-"}</div>
  </div>
);

const PeerVerificationViewModal = ({
  open,
  onClose,
  row,
  imageUrl,
  timezone,
  statusLabel,
  statusVariant,
  reasonLabel,
  t,
}: Props) => {
  const [imagePreviewModal, setImagePreviewModal] = useState(false);
  const [imagePreviewLink, setImagePreviewLink] = useState("");
  useHeadlessDialogEscapeClose(open, onClose);

  const colleagueNames =
    row?.colleague?.name ||
    row?.assignedColleagues?.map((person) => person.name).filter(Boolean).join(", ") ||
    "-";

  const handleClickImage = (url: string) => {
    setImagePreviewLink(url);
    setImagePreviewModal(true);
  };

  const handleImageModalClose = () => {
    setImagePreviewLink("");
    setImagePreviewModal(false);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) {
            handleImageModalClose();
            onClose();
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("peer_verification.view_details")}</DialogTitle>
          </DialogHeader>
          <div className="dialog-body max-h-[75vh] overflow-y-auto px-6 py-4">
            <div className="space-y-4">
              {imageUrl ? (
                <div>
                  <div className="mb-2 text-sm font-medium text-muted">{t("peer_verification.photo")}</div>
                  <div className="group relative w-24 cursor-pointer">
                    <div
                      className="aspect-square overflow-hidden rounded-xl border-2 border-border bg-transparent shadow-sm transition-colors duration-300 hover:border-indigo-500 hover:shadow-lg"
                      onClick={() => handleClickImage(imageUrl)}
                    >
                      <Image
                        src={imageUrl}
                        alt={t("peer_verification.photo")}
                        width={200}
                        height={200}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        unoptimized
                        onError={(event) => {
                          event.currentTarget.src =
                            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                        }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-0 transition duration-300 group-hover:bg-opacity-20">
                        <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <div className="rounded-full bg-white p-2 shadow-lg">
                            <EyeIcon className="h-5 w-5 text-gray-600" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="space-y-3">
                <DetailRow label={t("peer_verification.guard")} value={row?.guard?.name || "-"} />
                <DetailRow label={t("peer_verification.colleague")} value={colleagueNames} />
                <DetailRow label={t("peer_verification.assigned_by")} value={row?.assignedBy?.name || "-"} />
                <DetailRow label={t("attendance.site_name")} value={row?.site?.name || "-"} />
                <DetailRow
                  label={t("peer_verification.deadline")}
                  value={
                    row?.deadlineAt
                      ? formatDateInTimezone(row.deadlineAt, timezone, "MMM DD, YYYY HH:mm")
                      : "-"
                  }
                />
                <DetailRow
                  label={t("peer_verification.captured_at")}
                  value={
                    row?.capturedAt
                      ? formatDateInTimezone(row.capturedAt, timezone, "MMM DD, YYYY HH:mm")
                      : "-"
                  }
                />
                <div className="flex min-w-0 gap-3">
                  <div className="w-2/5 shrink-0 text-sm font-medium text-muted">
                    {t("peer_verification.status")}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                    {reasonLabel ? <p className="text-xs text-muted-foreground">{reasonLabel}</p> : null}
                  </div>
                </div>
                {row?.submitNote ? (
                  <DetailRow label={t("peer_verification.submit_note")} value={row.submitNote} />
                ) : null}
                {row?.reviewNote ? (
                  <DetailRow label={t("peer_verification.review_note")} value={row.reviewNote} />
                ) : null}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {imagePreviewModal ? (
        <ImagePreviewModal
          modalOpen={imagePreviewModal}
          modelClose={handleImageModalClose}
          imagePreview={imagePreviewLink}
        />
      ) : null}
    </>
  );
};

export default PeerVerificationViewModal;
