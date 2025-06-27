"use client"

import { ArrowDownLeft, ArrowUpRight, Edit, Eye, MapPin, Plus, Trash2 } from "lucide-react"
import type React from "react"
import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import moment from "moment"
import MapViewModal from "@/modals/LeaveMapViewModal"
import AttendanceUpdateModal from "@/modals/AttendanceUpdateModal"
import AttendanceCreateModal from "@/modals/AttendanceCreateModal"
import Swal from "sweetalert2"
import { deleteAttendance } from "@/actions/attendanceAction"
import { useQueryClient } from "react-query"
import { UserType } from "@/actions/clientCommon"
import { useAuthStore } from "@/hooks/useAuthStore"
import permissionProvider from "@/context/PermissionProvider"


export interface AttendanceData {
  _id: string
  date: string
  status: number
  autoAttendanceStatus: number
  effectiveMinutes: number
  grossMinutes: number
  guard: {
    _id: string
    name: string
    email: string
    mobile: string
    profileImage: string | null
  }
  attendances: Array<{
    _id: string
    checkIn: string
    checkOut: string
    autoCheckedOut: boolean
    manualCheckIn: boolean
    manualCheckOut: boolean
    checkInLocation: {
      address: {
        fullAddress: string
        country: string
        state: string
        city: string
        street: string
        zipCode: string
      }
      countryId: string | null
      stateId: string | null
      cityId: string | null
      location: {
        type: string
        coordinates: number[]
      }
    }
    checkOutLocation: {
      address: {
        fullAddress: string
        country: string
        state: string
        city: string
        street: string
        zipCode: string
      }
      countryId: string | null
      stateId: string | null
      cityId: string | null
      location: {
        type: string
        coordinates: number[]
      }
    }
  }>
  schedule: {
    _id: string
    siteId: string
    fromDate: string
    toDate: string
  }
  site: {
    _id: string
    name: string
    address: any
  },
  shifting: {
    shiftName: string
    startTime: string
    endTime: string
  }
  type?: number // 1 for check-in, 2 for check-out
}

interface AttendanceListItemProps {
  attendanceData: AttendanceData
  t: (key: string) => string
}

const AttendanceListItem: React.FC<AttendanceListItemProps> = ({ attendanceData, t }) => {
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  const [isMapModalOpen, setIsMapModalOpen] = useState(false)
  const [popupPosition, setPopupPosition] = useState({ top: 0, showAbove: false })
  const popupRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const [openModal, setOpenModal] = useState(false)
  const [editData, setEditData] = useState<AttendanceData | null>(null)
  const [openAttendanceModal, setOpenAttendanceModal] = useState(false)
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null)
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();

  useEffect(() => {
    if (!isPopupOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(event.target as Node)) {
        setIsPopupOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [isPopupOpen])

  // Calculate popup position based on available space
  const calculatePopupPosition = () => {
    if (!buttonRef.current) return

    const buttonRect = buttonRef.current.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const popupHeight = 300 // Approximate popup height
    const spaceBelow = viewportHeight - buttonRect.bottom
    const spaceAbove = buttonRect.top

    // If there's not enough space below but enough space above, show popup above
    const showAbove = spaceBelow < popupHeight && spaceAbove > popupHeight

    setPopupPosition({
      top: showAbove ? -popupHeight : buttonRect.height + 20,
      showAbove
    })
  }

  const handlePopupToggle = () => {
    if (!isPopupOpen) {
      calculatePopupPosition()
    }
    setIsPopupOpen((prev) => !prev)
  }

  // Convert minutes to hours format
  const convertMinutesToHours = (minutes: number): string => {
    if (!minutes || minutes === 0) return "-"
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours.toString().padStart(2, "0")}h ${mins.toString().padStart(2, "0")}m`
  }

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
    )
  }


  const statusInfo = getStatusInfo(attendanceData.autoAttendanceStatus)
  const effectiveHours = convertMinutesToHours(attendanceData.effectiveMinutes)
  const grossHours = convertMinutesToHours(attendanceData.grossMinutes)

  const handleCheckInEditData = (data: any, attendanceData: AttendanceData) => {
    setEditData({ ...data, type: 1, date: attendanceData.date });
    setOpenModal(true)
  }
  const handleCheckOutEditData = (data: any, attendanceData: AttendanceData) => {
    setEditData({ ...data, type: 2, date: attendanceData.date });
    setOpenModal(true)
  }
  const handleModalClose = () => {
    setOpenModal(false)
    setEditData(null)
  }

  const handleCreateAttendanceData = (data: AttendanceData) => {
    setEditAttendanceData(data);
    setOpenAttendanceModal(true)
  }
  const handleAttendanceModalClose = () => {
    setOpenAttendanceModal(false)
    setEditAttendanceData(null)
  }

  const handleDelete = async (data: any) => {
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
            return false
          } else {
            Swal.fire(
              t("common.success"),
              t("attendance.delete_success"),
              "success"
            );
            return true
          }
        } catch (error: any) {
          Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error")
          return false
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    })
    if (confirmed.isConfirmed) {
      queryClient.invalidateQueries(['attendance-list']);
    }
  }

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
              {moment(attendanceData.date).format("MMM DD, ddd")}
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
              <div className="w-[18%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{effectiveHours}</span>
              </div>

              {/* Gross Hours */}
              <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{grossHours}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Button
                  ref={buttonRef}
                  className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                  onClick={handlePopupToggle}
                >
                  <Eye className="h-4 w-4 text-primary group-hover:text-white" />
                </Button>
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
                <Button
                  ref={buttonRef}
                  className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                  onClick={handlePopupToggle}
                >
                  <Eye className="h-4 w-4 text-primary group-hover:text-white" />
                </Button>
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
              <Button
                ref={buttonRef}
                className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                onClick={handlePopupToggle}
              >
                <Eye className="h-4 w-4 text-primary group-hover:text-white" />
              </Button>
            </div>
          </>
        )}

        {/* Popup with dynamic positioning */}
        {isPopupOpen && (
          <div
            ref={popupRef}
            className="absolute right-10 w-auto bg-white dark:bg-background shadow-lg rounded-lg p-2.5 z-10 border"
            style={{
              top: `${popupPosition.top}px`,
              ...(popupPosition.showAbove && {
                transform: 'translateY(-100%)',
                top: '0px'
              })
            }}
          >

            <div className="bg-gray-100 dark:bg-card p-2 rounded-t-lg flex justify-between items-center gap-2">
              <div>
                <p className="text-sm font-semibold">{attendanceData?.site?.name}</p>
                <p className="text-sm">{attendanceData?.guard?.name}</p>
              </div>
              {([UserType.COMPANY].includes(adminData.userType) || ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_upsert_manual"))) && attendanceData?.schedule && (
                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleCreateAttendanceData(attendanceData)}>
                  <Plus size={16} />
                </Button>
              )}
            </div>

            <div className="border-b border-gray-300 my-2"></div>
            {attendanceData?.attendances && attendanceData.attendances.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                {attendanceData.attendances.map((attendance, index) => (
                  <li key={attendance._id} className="flex items-center justify-between gap-2">

                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1">
                        <ArrowDownLeft className="text-green-400 h-4 w-4" />
                        <span className="text-sm">{moment(attendance.checkIn).format("DD/MM/YYYY hh:mm A")}</span>

                        {([UserType.COMPANY].includes(adminData.userType) || ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_upsert_manual"))) && (
                          <Button size="icon-sm" variant="lightPrimary" onClick={() => handleCheckInEditData(attendance, attendanceData)}>
                            <Edit size={16} />
                          </Button>
                        )}
                      </span>

                      <span className="flex items-center gap-1">
                        <ArrowUpRight className="text-red-400 h-4 w-4" />
                        {attendance.autoCheckedOut ? (
                          <>
                            <span className="text-xs">{t("attendance.missing")}</span>
                          </>
                        ) : (
                          <>
                            <span className="text-sm">
                              {attendance.checkOut ? moment(attendance.checkOut).format("DD/MM/YYYY hh:mm A") : "--"}
                            </span>
                          </>
                        )}

                        {([UserType.COMPANY].includes(adminData.userType) || ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_upsert_manual"))) && (
                          <Button
                            size="icon-sm"
                            variant="lightPrimary"
                            onClick={() => handleCheckOutEditData(attendance, attendanceData)}
                          >
                            <Edit size={16} />
                          </Button>
                        )}
                      </span>
                    </div>
                    <div>
                      {([UserType.COMPANY].includes(adminData.userType) || ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_delete"))) && (
                        <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(attendance)}>
                          <Trash2 size={16} />
                        </Button>
                      )}
                    </div>

                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-center text-gray-500 text-sm py-4">
                {!attendanceData?.schedule ?
                  t("attendance.schedule_not_found") :
                  t("attendance.no_attendance_records")
                }
              </div>
            )}
          </div>
        )}

      </div >


      {/* Map Modal */}
      {
        isMapModalOpen && (
          <MapViewModal
            attendances={attendanceData.attendances}
            guardName={attendanceData.guard.name}
            date={attendanceData.date}
            onClose={() => setIsMapModalOpen(false)}
          />
        )
      }
      {
        openModal && (
          <AttendanceUpdateModal
            open={openModal}
            close={handleModalClose}
            editData={editData}
            t={t}
          />
        )
      }
      {
        openAttendanceModal && (
          <AttendanceCreateModal
            open={openAttendanceModal}
            close={handleAttendanceModalClose}
            editData={editAttendanceData}
            t={t}
          />
        )
      }
    </>
  )
}

export default AttendanceListItem