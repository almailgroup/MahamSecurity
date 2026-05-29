"use client";

import { ArrowDownLeft, ArrowUpRight, Edit, Eye, ImageIcon, MapPin, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import moment from "moment-timezone";
import MapViewModal from "@/modals/LeaveMapViewModal";
import AttendanceUpdateModal from "@/modals/AttendanceUpdateModal";
import AttendanceCreateModal from "@/modals/AttendanceCreateModal";
import Swal from "sweetalert2";
import { deleteAttendance } from "@/actions/attendanceAction";
import { useQueryClient } from "react-query";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import SelfiePreviewModal from "./SelfiePreviewModal";

export interface AttendanceData {
  _id: string;
  date: string;
  status: number;
  autoAttendanceStatus: number;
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
}

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!BASE_IMAGE_URL) return url;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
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
}) => {
  const formatInTimezone = (dateStr: string) => {
    const tz = attendanceTimezone || moment.tz.guess();
    return moment.tz(dateStr, tz).format("DD/MM/YYYY hh:mm A");
  };

  return (
    <div className="w-auto bg-white dark:bg-background p-0 rounded-lg">
      <div className="bg-gray-100 dark:bg-card p-2 rounded-t-lg flex justify-between items-center gap-2">
        <div>
          <p className="text-sm font-semibold">{attendanceData?.site?.name}</p>
          <p className="text-sm">{attendanceData?.guard?.name}</p>
        </div>
        {([UserType.COMPANY].includes(adminData.userType) ||
          ([UserType.SUPERVISOR].includes(adminData.userType) &&
            permissions.includes("attendance_upsert_manual"))) &&
          attendanceData?.schedule && (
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
      <div className="border-b border-gray-300 dark:border-gray-600 mb-2"></div>
      {attendanceData?.attendances && attendanceData.attendances.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1.5 max-h-48 overflow-y-auto px-2 pb-2">
          {attendanceData.attendances.map((attendance, index) => (
            <li key={attendance._id} className="flex items-center justify-between gap-2">
              <div className="flex flex-col xsm:flex-row items-center justify-between gap-1 sm:gap-2 max-xsm:border max-xsm:rounded-lg max-xsm:p-2 w-full">
                <span className="flex items-center gap-1 w-full">
                  <ArrowDownLeft className="text-green-400 h-4 w-4" />
                  <span className="text-sm flex-grow">
                    {formatInTimezone(attendance.checkIn)}
                  </span>
                  {([UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                      permissions.includes("attendance_upsert_manual"))) && (
                      <Button
                        size="sm"
                        variant="lightPrimary"
                        className="size-8 px-2"
                        onClick={() => onCheckInEdit(attendance, attendanceData)}
                      >
                        <Edit size={16} />
                      </Button>
                    )}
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
                          ? formatInTimezone(attendance.checkOut)
                          : "--"}
                      </span>
                    </>
                  )}
                  {([UserType.COMPANY].includes(adminData.userType) ||
                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                      permissions.includes("attendance_upsert_manual"))) && (
                      <Button
                        size="sm"
                        variant="lightPrimary"
                        className="size-8 px-2"
                        onClick={() => onCheckOutEdit(attendance, attendanceData)}
                      >
                        <Edit size={16} />
                      </Button>
                    )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {attendance.selfieVerifications?.imageUrl ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="lightWarning"
                    className="size-8 px-2"
                    title={t("common.view")}
                    onClick={() => onViewSelfie(resolveImageUrl(attendance.selfieVerifications?.imageUrl))}
                  >
                    <ImageIcon size={16} />
                  </Button>
                ) : null}
                {([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("attendance_delete"))) && (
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
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();

  // Convert minutes to hours format
  const convertMinutesToHours = (minutes: number, locale: "en" | "ar" = "en"): string => {
    if (!minutes || minutes === 0) return "-";

    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    // Format numbers based on locale
    const formatter = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
    const formattedHours = formatter.format(hours);
    const formattedMinutes = formatter.format(mins);

    // Unit labels
    const units = {
      en: { h: "h", m: "m" },
      ar: { h: "س", m: "د" },
    };

    return `${formattedHours}${units[locale].h} ${formattedMinutes}${units[locale].m}`;
  };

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
  const effectiveHours = convertMinutesToHours(attendanceData.effectiveMinutes, (lng as "en" | "ar") || "en");
  const grossHours = convertMinutesToHours(attendanceData.grossMinutes, (lng as "en" | "ar") || "en");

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
            <span className="text-[13px] font-medium">{moment.tz(attendanceData.date, adminData?.attendanceTimezone || moment.tz.guess()).format("MMM DD, ddd")}</span>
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
              <div className="w-[18%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{effectiveHours}</span>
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
            <div className="w-[18%] px-3.5 py-3 flex items-center justify-center">
              <span className="text-[13px] font-medium">{effectiveHours}</span>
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
        <AttendanceUpdateModal open={openModal} close={handleModalClose} editData={editData} t={t} lng={lng} />
      )}

      {openAttendanceModal && (
        <AttendanceCreateModal
          open={openAttendanceModal}
          close={handleAttendanceModalClose}
          editData={editAttendanceData}
          t={t}
          lng={lng}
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
