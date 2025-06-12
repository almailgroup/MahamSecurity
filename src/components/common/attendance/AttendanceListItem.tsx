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
import { authStore } from "@/context/AuthProvider"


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
  const popupRef = useRef<HTMLDivElement | null>(null)
  const [openModal, setOpenModal] = useState(false)
  const [editData, setEditData] = useState<AttendanceData | null>(null)
  const [openAttendanceModal, setOpenAttendanceModal] = useState(false)
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null)
  const queryClient = useQueryClient();
  const { adminData } = authStore();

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
      1: { label: "PRESENT", color: "bg-green-100 text-green-800 border-green-200" },
      2: { label: "ABSENT", color: "bg-red-100 text-red-800 border-red-200" },
      3: { label: "LEAVE", color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
      4: { label: "HOLIDAY", color: "bg-blue-100 text-blue-800 border-blue-200" },
      5: { label: "W-OFF", color: "bg-gray-200 text-gray-500 border-gray-300" },
      6: { label: "SCHEDULED", color: "bg-purple-100 text-purple-800 border-purple-200" },

    }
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
      title: "Are you sure?",
      text: `You want to delete this attendance?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes",
      cancelButtonText: "Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const response = await deleteAttendance(data?._id);
          if (response.status == 2) {
            Swal.fire("Error", `${response.error.error}` || "Failed to delete attendance", "error");
            return false
          } else {
            Swal.fire(
              "Success",
              `This attendance has been deleted successfully`,
              "success"
            );
            return true
          }
        } catch (error: any) {
          Swal.fire("Error", error.message || "Failed to delete site", "error")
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
        className={`body w-full flex text-muted border-b border-border cursor-default text-sm font-medium relative bg-lightPrimary hover:bg-gray-50"
          }`}
      >

        {/* Date */}
        <div className="max-w-[24%] min-w-[20%] px-4 py-3 flex items-center justify-start">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-gray-900">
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
            <span className="text-[13px] font-medium text-gray-900 truncate">{attendanceData?.guard?.name ?? "-"}</span>
          </div>
        </div>

        {/* Site Name */}
        <div className="min-w-[15%] px-3.5 py-3 flex items-center">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium text-gray-900 truncate">{attendanceData?.site?.name ?? "-"}</span>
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
                <span className="text-[13px] font-medium text-gray-700">{effectiveHours}</span>
              </div>

              {/* Gross Hours */}
              <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium text-gray-700">{grossHours}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Button
                  className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                  onClick={(e) => {
                    setIsPopupOpen((prev) => !prev)
                  }}
                >
                  <Eye className="h-4 w-4 text-primary group-hover:text-white" />
                </Button>
              </div>
            </>
          ) : (
            // Show "Full Day Off" when no attendances but still show view button
            <>
              <div className="w-[44%] flex items-center justify-center py-3 col-span-2">
                <span className="text-[#6C6C80] font-small">Full Day Off</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Button
                  className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                  onClick={(e) => {
                    setIsPopupOpen((prev) => !prev)
                  }}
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
              <span className="text-[13px] font-medium text-gray-700">{effectiveHours}</span>
            </div>

            {/* Gross Hours */}
            <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
              <span className="text-[13px] font-medium text-gray-700">{grossHours}</span>
            </div>

            {/* Log Button */}
            <div className="w-[8%] py-3 flex items-center justify-center">
              <Button
                className="p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary hover:bg-primary group"
                onClick={(e) => {
                  setIsPopupOpen((prev) => !prev)
                }}
              >
                <Eye className="h-4 w-4 text-primary group-hover:text-white" />
              </Button>
            </div>
          </>
        )}

        {/* Popup */}
        {isPopupOpen && (
          <div
            ref={popupRef}
            className="absolute right-4 top-full mt-1 w-80 bg-white shadow-lg rounded-lg p-2.5 z-10 border"
          >

            <div className="bg-gray-100 p-2 rounded-t-lg flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-700 font-semibold">{attendanceData?.site?.name}</p>
                <p className="text-sm text-gray-500">{attendanceData?.guard?.name}</p>
              </div>
              {attendanceData?.schedule && adminData?.userType !== UserType.SITES &&
                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleCreateAttendanceData(attendanceData)}>
                  <Plus size={16} />
                </Button>
              }
            </div>

            <div className="border-b border-gray-300 my-2"></div>
            {attendanceData?.attendances && attendanceData.attendances.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                {attendanceData.attendances.map((attendance, index) => (
                  <li key={attendance._id} className="flex items-center justify-between">

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <ArrowDownLeft className="text-green-400 h-4 w-4" />
                        <span className="text-sm">{moment(attendance.checkIn).format("DD/MM/YYYY hh:mm A")}</span>
                        
                        {adminData?.userType !== UserType.SITES && (
                          <Button size="icon-sm" variant="lightPrimary" onClick={() => handleCheckInEditData(attendance, attendanceData)}>
                            <Edit size={16} />
                          </Button>
                        )}
                      </span>

                      <span className="flex items-center gap-1">
                        <ArrowUpRight className="text-red-400 h-4 w-4" />
                        {attendance.autoCheckedOut ? (
                          <>
                            <span className="text-xs">MISSING</span>
                          </>
                        ) : (
                          <>
                            <span className="text-sm">
                              {attendance.checkOut ? moment(attendance.checkOut).format("DD/MM/YYYY hh:mm A") : "--"}
                            </span>
                          </>
                        )}

                        {adminData?.userType !== UserType.SITES && (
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
                      {adminData?.userType !== UserType.SITES && (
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
                  "Schedule not found" :
                  "No attendance records"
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