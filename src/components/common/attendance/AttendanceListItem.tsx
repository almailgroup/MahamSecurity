import { ArrowDownLeft, ArrowUpRight, Eye } from "lucide-react";
import React, { useState, useRef, useEffect } from "react";
import RenderTimelin from "./RenderTimelin";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import moment from "moment";

const AttendanceListItem = () => {
  // Static data for demonstration
  const date = "2024-06-01";
  const arriveTime = "09:15:00";
  const effectiveHours = "07h 30m 00s";
  const grossHours = "08h 45m 00s";
  const isOnLeave = false;
  const sessions = [
    { checkInTime: "09:15 AM", checkOutTime: "12:30 PM" },
    { checkInTime: "01:30 PM", checkOutTime: "06:00 PM" },
  ];
  const leaveInfo = [];
  const isWeeklyOff = false;
  const weeklyOffType = "Sunday";
  const isHoliday = false;
  const holidayName = "";

  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const popupRef = useRef<HTMLDivElement | null>(null);

  // Close popup on outside click
  useEffect(() => {
    if (!isPopupOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(event.target as Node)) {
        setIsPopupOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isPopupOpen]);

  const calculateBreakDuration = (effectiveHours: string, grossHours: string) => {
    // Static break duration for demo
    return "01h 15m 00s";
  };

  return (
    <div className="body w-full flex text-muted border-b border-border cursor-default text-sm font-medium relative">
      <div className="w-[20%] p-1 py-3 flex items-center">
        <span className="flex items-center gap-2 relative">
          <span className="text-[13px] font-medium px-1 py-[3px] rounded-sm leading-none">
            {moment(date).format("MMM DD, ddd")}
          </span>
        </span>
      </div>
      {/* Static: Regular attendance row */}
      <>
        <div className="w-[35%] py-3 flex items-center">
          <RenderTimelin />
        </div>
        <div className="w-[15%] py-3 flex items-center">{effectiveHours}</div>
        <div className="w-[15%] py-3 flex items-center">{grossHours}</div>
        <div className="w-[15%] py-3 flex items-center">
          {calculateBreakDuration(effectiveHours, grossHours)}
        </div>
        <div className="w-[10%] py-3 flex items-center">09h 15m 00s AM</div>
        <div className="w-[5%] py-3 flex items-center">
          <Button
            className="p-0 h-6 w-6 shadow-none rounded-md bg-transparent border border-primary hover:bg-primary group"
            onClick={(e) => {
              setIsPopupOpen((prev) => !prev);
            }}
          >
            <Eye className="h-4 w-4 text-primary group-hover:text-white" />
          </Button>
        </div>
      </>
      {/* Static Popup */}
      {isPopupOpen ? (
        <div
          ref={popupRef}
          className="absolute right-0 top-full mt-0 w-56 bg-white shadow-custom rounded-lg p-2.5 z-10 border"
        >
          <div className="bg-gray-200 p-2 rounded-t-lg">
            <p className="text-sm text-gray-700 font-semibold">
              General Shift
            </p>
            <p className="text-sm text-gray-500">
              9:00 AM - 6:00 PM
            </p>
          </div>
          <div className="border-b border-gray-300 my-2"></div>
          <ul className="mt-2 flex flex-col gap-1.5">
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ArrowDownLeft className="text-green-400 h-4 w-4" />
                09:15 AM
              </span>
              <span className="flex items-center gap-1">
                <ArrowUpRight className="text-red-400 h-4 w-4" />
                12:30 PM
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ArrowDownLeft className="text-green-400 h-4 w-4" />
                01:30 PM
              </span>
              <span className="flex items-center gap-1">
                <ArrowUpRight className="text-red-400 h-4 w-4" />
                06:00 PM
              </span>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
};

export default AttendanceListItem;


