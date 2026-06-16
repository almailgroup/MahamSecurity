"use client";

import { ArrowDownLeft, ArrowUpRight, Edit, Eye, ImageIcon, MapPin, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import moment from "moment-timezone";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { formatMinutesAsHoursAndMinutes, localizeFormattedDateDigits } from "@/utils/numeralUtils";
import MapViewModal from "@/modals/LeaveMapViewModal";
import AttendanceUpdateModal from "@/modals/AttendanceUpdateModal";
import AttendanceCreateModal from "@/modals/AttendanceCreateModal";
import ManualAttendanceApprovalPromptModal, {
  ManualAttendanceApprovalRequestSummary,
} from "@/modals/ManualAttendanceApprovalPromptModal";
import Swal from "sweetalert2";
import { deleteAttendance } from "@/actions/attendanceAction";
import { useQueryClient } from "react-query";
import {
  AttendanceApprovalStatus,
  AttendanceRejectionActionType,
  UserType,
} from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import {
  canManualAttendanceUpsert,
  collectPendingApprovalRequests,
  hasPendingAttendanceApproval,
} from "@/helpers/attendanceManualApprovalHelper";
import SelfiePreviewModal from "./SelfiePreviewModal";

export interface AttendanceData {
  _id: string;
  date: string;
  status: number;
  autoAttendanceStatus: number;
  hasApprovalRejection?: boolean;
  approvalRejectionActionType?: number | null;
  effectiveMinutes: number;
  grossMinutes: number;
  guard: {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage: string | null;
  };
  attendances: Array<{
    _id: string;
    checkIn: string;
    checkOut: string;
    autoCheckedOut: boolean;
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
    selfieVerifications?: {
      imageUrl: string;
      latitude: number;
      longitude: number;
      capturedAt: string;
    };
    checkOutSelfieVerifications?: {
      imageUrl: string;
      latitude: number;
      longitude: number;
      capturedAt: string;
    };
    checkInApprovalStatus?: number | null;
    checkOutApprovalStatus?: number | null;
    checkInRejectionActionType?: number | null;
    checkOutRejectionActionType?: number | null;
    checkInPenaltyAmount?: number | null;
    checkOutPenaltyAmount?: number | null;
    checkInApprovalRequest?: {
      _id: string;
      type: number;
      status: number;
      siteStatus?: number;
      companyStatus?: number;
      isManualEntry?: boolean;
    } | null;
    checkOutApprovalRequest?: {
      _id: string;
      type: number;
      status: number;
      siteStatus?: number;
      companyStatus?: number;
      isManualEntry?: boolean;
    } | null;
  }>;
  schedule: {
    _id: string;
    siteId: string;
    fromDate: string;
    toDate: string;
  };
  site: {
    _id: string;
    name: string;
    address: any;
  };
  shifting: {
    shiftName: string;
    startTime: string;
    endTime: string;
  };
  type?: number; // 1 for check-in, 2 for check-out
}

interface AttendanceListItemProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  lng: string;
}

// Common Popover Content Component
interface AttendancePopoverContentProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  onCheckInEdit: (data: any, attendanceData: AttendanceData) => void;
  onCheckOutEdit: (data: any, attendanceData: AttendanceData) => void;
  onCreateAttendance: (data: AttendanceData) => void;
  onDelete: (data: any) => void;
  adminData: any;
  permissions: string[];
  attendanceTimezone: string;
  onViewSelfie: (imageUrl: string) => void;
  onReviewPendingApprovals: (attendanceData: AttendanceData) => void;
}

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!BASE_IMAGE_URL) return url;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
};

const SelfieImageButton: React.FC<{
  imageUrl?: string;
  title: string;
  onView: (imageUrl: string) => void;
}> = ({ imageUrl, title, onView }) => {
  if (!imageUrl) return null;
  return (
    <Button
      type="button"
      size="sm"
      variant="lightWarning"
      className="size-8 px-2"
      title={title}
      onClick={() => onView(resolveImageUrl(imageUrl))}
    >
      <ImageIcon size={16} />
    </Button>
  );
};

type RecordApprovalBadgeKey =
  | { kind: "pending" }
  | { kind: "penalty"; amount?: number | null }
  | { kind: "halfDay" }
  | { kind: "absent" };

const collectRecordApprovalBadges = (
  attendances: AttendanceData["attendances"] | undefined
): RecordApprovalBadgeKey[] => {
  if (!attendances?.length) return [];

  const seen = new Set<string>();
  const badges: RecordApprovalBadgeKey[] = [];

  const add = (badge: RecordApprovalBadgeKey) => {
    if (badge.kind === "penalty") {
      const existingIndex = badges.findIndex((b) => b.kind === "penalty");
      if (existingIndex >= 0) {
        const existing = badges[existingIndex];
        if (existing.kind === "penalty") {
          const prev = existing.amount ?? 0;
          const next = badge.amount ?? 0;
          existing.amount = Math.max(prev, next) || prev || next || null;
        }
        return;
      }
      seen.add("penalty");
      badges.push(badge);
      return;
    }

    const key = badge.kind;
    if (seen.has(key)) return;
    seen.add(key);
    badges.push(badge);
  };

  for (const attendance of attendances) {
    const sides = [
      {
        status: attendance.checkInApprovalStatus,
        rejectionActionType: attendance.checkInRejectionActionType,
        penaltyAmount: attendance.checkInPenaltyAmount,
      },
      {
        status: attendance.checkOutApprovalStatus,
        rejectionActionType: attendance.checkOutRejectionActionType,
        penaltyAmount: attendance.checkOutPenaltyAmount,
      },
    ];

    for (const side of sides) {
      if (side.status === AttendanceApprovalStatus.PENDING) {
        add({ kind: "pending" });
        continue;
      }

      if (side.status !== AttendanceApprovalStatus.REJECTED) continue;

      if (side.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
        add({ kind: "penalty", amount: side.penaltyAmount });
      } else if (side.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
        add({ kind: "halfDay" });
      } else if (side.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
        add({ kind: "absent" });
      }
    }
  }

  const order: Record<RecordApprovalBadgeKey["kind"], number> = {
    pending: 0,
    penalty: 1,
    halfDay: 2,
    absent: 3,
  };

  return badges.sort((a, b) => order[a.kind] - order[b.kind]);
};

const AttendanceApprovalBadge = ({
  approvalStatus,
  rejectionActionType,
  penaltyAmount,
  t,
}: {
  approvalStatus?: number | null;
  rejectionActionType?: number | null;
  penaltyAmount?: number | null;
  t: (key: string) => string;
}) => {
  if (approvalStatus === AttendanceApprovalStatus.PENDING) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40">
        {t("leave.pending")}
      </span>
    );
  }

  if (approvalStatus !== AttendanceApprovalStatus.REJECTED) {
    return null;
  }

  if (rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-500/40">
        {penaltyAmount
          ? `${t("attendance.approval_reject_penalty_deduction")} (₹${penaltyAmount})`
          : t("attendance.approval_reject_penalty_deduction")}
      </span>
    );
  }

  if (rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-500/40">
        {t("attendance.approval_reject_half_day_leave")}
      </span>
    );
  }

  if (rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-500/40">
        {t("attendance.approval_reject_full_day_absent")}
      </span>
    );
  }

  return null;
};

const AttendanceRecordApprovalBadges = ({
  attendances,
  t,
}: {
  attendances?: AttendanceData["attendances"];
  t: (key: string) => string;
}) => {
  const badges = collectRecordApprovalBadges(attendances);
  if (!badges.length) return null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
      {badges.map((badge, index) => {
        if (badge.kind === "pending") {
          return (
            <AttendanceApprovalBadge
              key={`pending-${index}`}
              approvalStatus={AttendanceApprovalStatus.PENDING}
              t={t}
            />
          );
        }

        if (badge.kind === "penalty") {
          return (
            <AttendanceApprovalBadge
              key={`penalty-${badge.amount ?? 0}-${index}`}
              approvalStatus={AttendanceApprovalStatus.REJECTED}
              rejectionActionType={AttendanceRejectionActionType.PENALTY_DEDUCTION}
              penaltyAmount={badge.amount}
              t={t}
            />
          );
        }

        if (badge.kind === "halfDay") {
          return (
            <AttendanceApprovalBadge
              key={`half-day-${index}`}
              approvalStatus={AttendanceApprovalStatus.REJECTED}
              rejectionActionType={AttendanceRejectionActionType.HALF_DAY_LEAVE}
              t={t}
            />
          );
        }

        if (badge.kind === "absent") {
          return (
            <AttendanceApprovalBadge
              key={`absent-${index}`}
              approvalStatus={AttendanceApprovalStatus.REJECTED}
              rejectionActionType={AttendanceRejectionActionType.FULL_DAY_ABSENT}
              t={t}
            />
          );
        }

        return null;
      })}
    </div>
  );
};

const AttendancePopoverContent: React.FC<AttendancePopoverContentProps> = ({
  attendanceData,
  t,
  onCheckInEdit,
  onCheckOutEdit,
  onCreateAttendance,
  onDelete,
  adminData,
  permissions,
  attendanceTimezone,
  onViewSelfie,
  onReviewPendingApprovals,
}) => {
  const canUpsert = canManualAttendanceUpsert(adminData.userType, permissions);
  const hasPendingApproval = hasPendingAttendanceApproval(attendanceData.attendances);
  const pendingApprovalRequests = collectPendingApprovalRequests(attendanceData.attendances);

  return (
    <div className="w-auto bg-white dark:bg-background p-0 rounded-lg">
      <div className="bg-gray-100 dark:bg-card p-2 rounded-t-lg flex justify-between items-center gap-2">
        <div>
          <p className="text-sm font-semibold">{attendanceData?.site?.name}</p>
          <p className="text-sm">{attendanceData?.guard?.name}</p>
        </div>
        {canUpsert && attendanceData?.schedule && !hasPendingApproval && (
            <Button
              size="sm"
              variant="lightPrimary"
              className="size-8 px-2"
              onClick={() => onCreateAttendance(attendanceData)}
            >
              <Plus size={16} />
            </Button>
          )}
      </div>
      {hasPendingApproval && pendingApprovalRequests.length > 0 && (
        <div className="px-2 pb-2 flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onReviewPendingApprovals(attendanceData)}
          >
            {t("attendance.review_pending_approval")}
          </Button>
        </div>
      )}
      <div className="border-b border-gray-300 dark:border-gray-600 mb-2"></div>
      {attendanceData?.attendances && attendanceData.attendances.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1.5 max-h-48 overflow-y-auto px-2 pb-2">
          {attendanceData.attendances.map((attendance, index) => (
            <li key={attendance._id} className="flex items-center justify-between gap-2">
              <div className="flex flex-col xsm:flex-row items-center justify-between gap-1 sm:gap-2 max-xsm:border max-xsm:rounded-lg max-xsm:p-2 w-full">
                <span className="flex items-center gap-1 w-full">
                  <ArrowDownLeft className="text-green-400 h-4 w-4" />
                  <span className="text-sm flex-grow">
                    {formatAttendanceCheckInOutDateTime(attendance.checkIn, attendanceTimezone)}
                  </span>
                  {canUpsert && !hasPendingApproval && (
                      <Button
                        size="sm"
                        variant="lightPrimary"
                        className="size-8 px-2"
                        onClick={() => onCheckInEdit(attendance, attendanceData)}
                      >
                        <Edit size={16} />
                      </Button>
                    )}
                  <SelfieImageButton
                    imageUrl={attendance.selfieVerifications?.imageUrl}
                    title={t("attendance.check_in")}
                    onView={onViewSelfie}
                  />
                </span>
                <span className="flex items-center gap-1 w-full">
                  <ArrowUpRight className="text-red-400 h-4 w-4" />
                  {attendance.autoCheckedOut ? (
                    <>
                      <span className="text-xs flex-grow">{t("attendance.missing")}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-sm flex-grow whitespace-nowrap">
                        {attendance.checkOut
                          ? formatAttendanceCheckInOutDateTime(attendance.checkOut, attendanceTimezone)
                          : "--"}
                      </span>
                    </>
                  )}
                  {canUpsert && !hasPendingApproval && (
                      <Button
                        size="sm"
                        variant="lightPrimary"
                        className="size-8 px-2"
                        onClick={() => onCheckOutEdit(attendance, attendanceData)}
                      >
                        <Edit size={16} />
                      </Button>
                    )}
                  {!attendance.autoCheckedOut && (
                    <SelfieImageButton
                      imageUrl={attendance.checkOutSelfieVerifications?.imageUrl}
                      title={t("attendance.check_out")}
                      onView={onViewSelfie}
                    />
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {(adminData.userType === UserType.COMPANY ||
                  (adminData.userType === UserType.SUPERVISOR &&
                    permissions.includes("attendance_delete"))) &&
                  !hasPendingApproval && (
                    <Button
                      size="sm"
                      variant="lightDanger"
                      className="size-8 px-2"
                      onClick={() => onDelete(attendance)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-center text-gray-500 text-sm py-4 px-2">
          {!attendanceData?.schedule ? t("attendance.schedule_not_found") : t("attendance.no_attendance_records")}
        </div>
      )}
    </div>
  );
};

const AttendanceListItem: React.FC<AttendanceListItemProps> = ({ attendanceData, t, lng }) => {
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editData, setEditData] = useState<AttendanceData | null>(null);
  const [openAttendanceModal, setOpenAttendanceModal] = useState(false);
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [selfieModalImage, setSelfieModalImage] = useState("");
  const [approvalPromptOpen, setApprovalPromptOpen] = useState(false);
  const [approvalPromptSource, setApprovalPromptSource] =
    useState<"after_save" | "pending_review">("after_save");
  const [manualApprovalRequests, setManualApprovalRequests] = useState<
    ManualAttendanceApprovalRequestSummary[]
  >([]);
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();

  // Get status label and color
  const getStatusInfo = (status: number) => {
    const statusMap = {
      1: { label: t("attendance.status.present"), color: "bg-green-100 text-green-800 border-green-200" },
      2: { label: t("attendance.status.absent"), color: "bg-red-100 text-red-800 border-red-200" },
      3: { label: t("attendance.status.leave"), color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
      4: { label: t("attendance.status.holiday"), color: "bg-blue-100 text-blue-800 border-blue-200" },
      5: { label: t("attendance.status.week_off"), color: "bg-gray-200 text-gray-500 border-gray-300" },
      6: { label: t("attendance.status.scheduled"), color: "bg-purple-100 text-purple-800 border-purple-200" },
    };
    return (
      statusMap[status as keyof typeof statusMap] || {
        label: "UNKNOWN",
        color: "bg-gray-100 text-gray-800 border-gray-200",
      }
    );
  };

  const statusInfo = getStatusInfo(attendanceData.autoAttendanceStatus);
  const effectiveHours = formatMinutesAsHoursAndMinutes(attendanceData.effectiveMinutes, lng);
  const grossHours = formatMinutesAsHoursAndMinutes(attendanceData.grossMinutes, lng);
  const handleCheckInEditData = (data: any, attendanceData: AttendanceData) => {
    setEditData({ ...data, type: 1, date: attendanceData.date });
    setOpenModal(true);
    setIsPopoverOpen(false);
  };

  const handleCheckOutEditData = (data: any, attendanceData: AttendanceData) => {
    setEditData({ ...data, type: 2, date: attendanceData.date });
    setOpenModal(true);
    setIsPopoverOpen(false);
  };

  const handleModalClose = () => {
    setOpenModal(false);
    setEditData(null);
  };

  const handleCreateAttendanceData = (data: AttendanceData) => {
    setEditAttendanceData(data);
    setOpenAttendanceModal(true);
    setIsPopoverOpen(false);
  };

  const handleAttendanceModalClose = () => {
    setOpenAttendanceModal(false);
    setEditAttendanceData(null);
  };

  const handleManualApprovalRequired = (approvalRequests: ManualAttendanceApprovalRequestSummary[]) => {
    setApprovalPromptSource("after_save");
    setManualApprovalRequests(approvalRequests);
    setApprovalPromptOpen(true);
  };

  const handleReviewPendingApprovals = (data: AttendanceData) => {
    const requests = collectPendingApprovalRequests(data.attendances);
    if (!requests.length) return;
    setApprovalPromptSource("pending_review");
    setManualApprovalRequests(requests);
    setApprovalPromptOpen(true);
    setIsPopoverOpen(false);
  };

  const handleApprovalPromptClose = () => {
    setApprovalPromptOpen(false);
    setManualApprovalRequests([]);
  };

  const handleDelete = async (data: any) => {
    setIsPopoverOpen(false);
    const confirmed = await Swal.fire({
      title: t("attendance.delete_confirm_title"), // "Are you sure?"
      text: t("attendance.delete_confirm_text"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const response = await deleteAttendance(data?._id);
          if (response.status == 2) {
            Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
            return false;
          } else {
            Swal.fire(t("common.success"), t("attendance.delete_success"), "success");
            return true;
          }
        } catch (error: any) {
          Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
          return false;
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
    if (confirmed.isConfirmed) {
      queryClient.invalidateQueries(["attendance-list"]);
    }
  };

  const handleViewSelfie = (imageUrl: string) => {
    setSelfieModalImage(imageUrl);
  };

  return (
    <>
      <div
        className={`body w-full flex border-b border-border cursor-default text-sm font-medium relative bg-lightPrimary hover:bg-gray-50"
          }`}
      >
        {/* Date */}
        <div className="max-w-[24%] min-w-[20%] px-4 py-3 flex items-center justify-start">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium">
              {localizeFormattedDateDigits(
                moment
                  .tz(attendanceData.date, adminData?.attendanceTimezone || moment.tz.guess())
                  .locale(moment.locale())
                  .format("MMM DD, ddd"),
                moment.locale()
              )}
            </span>
            {[2, 3, 4, 5].includes(attendanceData?.autoAttendanceStatus) && (
              <span className={`px-2 py-[2px] rounded text-[11px] font-semibold border ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            )}
          </div>
        </div>

        {/* Guard Name */}
        <div className="min-w-[15%] px-3.5 py-3 flex items-center">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium truncate">{attendanceData?.guard?.name ?? "-"}</span>
          </div>
        </div>

        {/* Site Name */}
        <div className="min-w-[15%] px-3.5 py-3 flex items-center">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium truncate">{attendanceData?.site?.name ?? "-"}</span>
          </div>
        </div>

        {attendanceData?.autoAttendanceStatus === 5 ? (
          // Check if there are attendances available
          attendanceData.attendances && attendanceData.attendances.length > 0 ? (
            <>
              {/* Show map, effective, gross, and view button when attendances exist */}
              {/* Attendance Visual */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-8 w-8 rounded-full hover:bg-blue-50"
                  onClick={() => setIsMapModalOpen(true)}
                >
                  <MapPin className="h-5 w-5 text-blue-500" />
                </Button>
              </div>

              {/* Effective Hours */}
              <div className="w-[18%] px-3.5 py-3 flex flex-col items-center justify-center">
                <span className="text-[13px] font-medium">{effectiveHours}</span>
                <AttendanceRecordApprovalBadges attendances={attendanceData.attendances} t={t} />
              </div>

              {/* Gross Hours */}
              <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{grossHours}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary dark:border-white hover:bg-primary dark:hover:bg-white/20 group">
                      <Eye className="h-4 w-4 text-primary dark:text-white group-hover:text-white" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-white dark:bg-gray-600" align="end">
                    <AttendancePopoverContent
                      attendanceData={attendanceData}
                      t={t}
                      onCheckInEdit={handleCheckInEditData}
                      onCheckOutEdit={handleCheckOutEditData}
                      onCreateAttendance={handleCreateAttendanceData}
                      onDelete={handleDelete}
                      adminData={adminData}
                      permissions={permissions}
                      attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                      onViewSelfie={handleViewSelfie}
                      onReviewPendingApprovals={handleReviewPendingApprovals}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </>
          ) : (
            // Show "Full Day Off" when no attendances but still show view button
            <>
              <div className="w-[44%] flex items-center justify-center py-3 col-span-2">
                <span className="font-small">{t("attendance.full_day_off")}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary dark:border-white hover:bg-primary dark:hover:bg-white/20 group">
                      <Eye className="h-4 w-4 text-primary dark:text-white group-hover:text-white" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-white dark:bg-gray-600" align="end">
                    <AttendancePopoverContent
                      attendanceData={attendanceData}
                      t={t}
                      onCheckInEdit={handleCheckInEditData}
                      onCheckOutEdit={handleCheckOutEditData}
                      onCreateAttendance={handleCreateAttendanceData}
                      onDelete={handleDelete}
                      adminData={adminData}
                      permissions={permissions}
                      attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                      onViewSelfie={handleViewSelfie}
                      onReviewPendingApprovals={handleReviewPendingApprovals}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </>
          )
        ) : (
          <>
            {/* Original logic for other statuses */}
            {/* Attendance Visual */}
            <div className="w-[8%] py-3 flex items-center justify-center">
              {attendanceData.attendances && attendanceData.attendances.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-8 w-8 rounded-full hover:bg-blue-50"
                  onClick={() => setIsMapModalOpen(true)}
                >
                  <MapPin className="h-5 w-5 text-blue-500" />
                </Button>
              ) : (
                <span className="text-gray-400">-</span>
              )}
            </div>

            {/* Effective Hours */}
            <div className="w-[18%] px-3.5 py-3 flex flex-col items-center justify-center">
              <span className="text-[13px] font-medium">{effectiveHours}</span>
              <AttendanceRecordApprovalBadges attendances={attendanceData.attendances} t={t} />
            </div>

            {/* Gross Hours */}
            <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
              <span className="text-[13px] font-medium">{grossHours}</span>
            </div>

            {/* Log Button */}
            <div className="w-[8%] py-3 flex items-center justify-center">
              <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary dark:border-white hover:bg-primary dark:hover:bg-white/20 group">
                    <Eye className="h-4 w-4 text-primary dark:text-white group-hover:text-white" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-white dark:bg-gray-600" align="end">
                  <AttendancePopoverContent
                    attendanceData={attendanceData}
                    t={t}
                    onCheckInEdit={handleCheckInEditData}
                    onCheckOutEdit={handleCheckOutEditData}
                    onCreateAttendance={handleCreateAttendanceData}
                    onDelete={handleDelete}
                    adminData={adminData}
                    permissions={permissions}
                    attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                    onViewSelfie={handleViewSelfie}
                    onReviewPendingApprovals={handleReviewPendingApprovals}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </>
        )}
      </div>

      {/* Map Modal */}
      {isMapModalOpen && (
        <MapViewModal
          attendances={attendanceData.attendances}
          guardName={attendanceData.guard.name}
          date={attendanceData.date}
          onClose={() => setIsMapModalOpen(false)}
          t={t}
        />
      )}

      {openModal && (
        <AttendanceUpdateModal
          open={openModal}
          close={handleModalClose}
          editData={editData}
          t={t}
          lng={lng}
          onApprovalRequired={handleManualApprovalRequired}
        />
      )}

      {openAttendanceModal && (
        <AttendanceCreateModal
          open={openAttendanceModal}
          close={handleAttendanceModalClose}
          editData={editAttendanceData}
          t={t}
          lng={lng}
          onApprovalRequired={handleManualApprovalRequired}
        />
      )}

      {approvalPromptOpen && (
        <ManualAttendanceApprovalPromptModal
          open={approvalPromptOpen}
          close={handleApprovalPromptClose}
          approvalRequests={manualApprovalRequests}
          promptSource={approvalPromptSource}
          userType={adminData?.userType}
          companyTimezone={adminData?.attendanceTimezone}
          t={t}
        />
      )}

      {selfieModalImage && (
        <SelfiePreviewModal
          imageUrl={selfieModalImage}
          imageAlt={attendanceData?.guard?.name || t("common.view")}
          closeLabel={t("common.close")}
          onClose={() => setSelfieModalImage("")}
        />
      )}
    </>
  );
};

export default AttendanceListItem;
