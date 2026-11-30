"use client";

import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "react-i18next";
import {
   buildLeaveDateDisplayRows,
   formatWeekOffRangeLabel,
   type GuardScheduleWindow,
} from "@/helpers/leaveWeekOffHelper";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

export interface LeaveDate {
   date: string; // Format: 'YYYY-MM-DD'
   durationType: number; // 1: FIRST_HALF, 2: SECOND_HALF, 3: FULL_DAY
}

interface DateItemProps {
   dates?: string[]; // Working leave dates in 'YYYY-MM-DD' format
   allDatesInRange?: string[]; // Full selected range including week-offs
   weekOffDays?: number[];
   timezone?: string;
   schedules?: GuardScheduleWindow[] | null;
   setLeaveData: (data: LeaveDate[]) => void;
   setDaysDifference: (days: number) => void;
   editData?: LeaveDate[] | null;
   isEditMode?: boolean;
}

const DateItem: React.FC<DateItemProps> = ({
   dates = [],
   allDatesInRange,
   weekOffDays,
   timezone = "",
   schedules,
   setLeaveData,
   setDaysDifference,
   editData = null,
   isEditMode = false,
}) => {
   const { t } = useTranslation();
   const [localLeaveData, setLocalLeaveData] = useState<LeaveDate[]>([]);

   const displayRows = useMemo(() => {
      const sourceDates = allDatesInRange?.length ? allDatesInRange : dates;
      if (!sourceDates.length) return [];

      return buildLeaveDateDisplayRows(sourceDates, weekOffDays, timezone, schedules);
   }, [allDatesInRange, dates, weekOffDays, timezone, schedules]);

   useEffect(() => {
      if (isEditMode && editData && editData.length > 0) {
         const toCalendarKey = (date: string) => formatDateInTimezone(date, timezone, "YYYY-MM-DD");
         const editDataMap = new Map(
            editData.map((item) => [toCalendarKey(item.date), item.durationType])
         );

         const initialData = dates.map((date) => ({
            date,
            durationType: editDataMap.get(toCalendarKey(date)) || 3,
         }));

         setLocalLeaveData(initialData);
         setLeaveData(initialData);
      } else {
         const initialData = dates.map((date) => ({
            date,
            durationType: 3,
         }));
         setLocalLeaveData(initialData);
         setLeaveData(initialData);
      }
   }, [dates, setLeaveData, editData, isEditMode, timezone]);

   useEffect(() => {
      const totalDays = localLeaveData.reduce((total, item) => {
         if (item.durationType === 3) return total + 1;
         if (item.durationType === 1 || item.durationType === 2) return total + 0.5;
         return total;
      }, 0);
      setDaysDifference(totalDays);
   }, [localLeaveData, setDaysDifference]);

   const handleDurationChange = (dateString: string, durationType: string) => {
      const updatedData = localLeaveData.map((item) =>
         item.date === dateString ? { ...item, durationType: Number.parseInt(durationType) } : item
      );
      setLocalLeaveData(updatedData);
      setLeaveData(updatedData);
   };

   const formatDisplayDate = (dateString: string) => {
      if (timezone) {
         return formatDateInTimezone(dateString, timezone, "DD-MM-YYYY");
      }

      const date = new Date(dateString);
      return date
         .toLocaleDateString("en-GB", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
         })
         .replace(/\//g, "-");
   };

   return (
      <div className="space-y-2 mt-3">
         {displayRows.map((row) => {
            if (row.type === "weekoff") {
               return (
                  <div
                     key={`weekoff-${row.startDate}-${row.endDate}`}
                     className="flex items-center justify-between p-3 rounded-lg border border-dashed border-amber-300/70 bg-amber-50/50 dark:bg-amber-950/20"
                  >
                     <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                        {formatWeekOffRangeLabel(
                           row.startDate,
                           row.endDate,
                           timezone,
                           t("leave.week_off_label")
                        )}
                     </span>
                  </div>
               );
            }

            const item = localLeaveData.find((leaveItem) => leaveItem.date === row.date);
            if (!item) return null;

            return (
               <div
                  key={item.date}
                  className="flex items-center justify-between p-3 bg-transparent rounded-lg border"
               >
                  <div className="flex-1">
                     <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {formatDisplayDate(item.date)}
                     </span>
                  </div>
                  <div className="flex-1 max-w-[140px]">
                     <Select
                        value={item.durationType.toString()}
                        onValueChange={(value) => handleDurationChange(item.date, value)}
                     >
                        <SelectTrigger className="h-8 text-xs">
                           <SelectValue placeholder="Select duration" />
                        </SelectTrigger>
                        <SelectContent>
                           <SelectItem value="3">{t("leave_duration.full_day")}</SelectItem>
                           <SelectItem value="1">{t("leave_duration.first_half")}</SelectItem>
                           <SelectItem value="2">{t("leave_duration.second_half")}</SelectItem>
                        </SelectContent>
                     </Select>
                  </div>
               </div>
            );
         })}
      </div>
   );
};

export default DateItem;
