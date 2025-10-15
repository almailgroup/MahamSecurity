"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import moment from "moment";

export interface LeaveDate {
   date: string; // Format: 'YYYY-MM-DD'
   durationType: number; // 1: FIRST_HALF, 2: SECOND_HALF, 3: FULL_DAY
}

interface DateItemProps {
   dates: string[]; // Array of date strings in 'YYYY-MM-DD' format
   leaveData: LeaveDate[];
   setLeaveData: (data: LeaveDate[]) => void;
   setDaysDifference: (days: number) => void;
   editData?: LeaveDate[] | null; // Add editData prop
   isEditMode?: boolean; // Add flag to know if we're in edit mode
}

const DateItem: React.FC<DateItemProps> = ({
   dates,
   leaveData,
   setLeaveData,
   setDaysDifference,
   editData = null,
   isEditMode = false,
}) => {
   const [localLeaveData, setLocalLeaveData] = useState<LeaveDate[]>([]);

   // Initialize leave data when dates change
   useEffect(() => {
      if (isEditMode && editData && editData.length > 0) {
         // In edit mode, use existing editData
         const editDataMap = new Map(
            editData.map((item) => [moment(item.date).format("DD-MM-YYYY"), item.durationType])
         );

         const initialData = dates.map((date) => ({
            date,
            durationType: editDataMap.get(moment(date).format("DD-MM-YYYY")) || 3, // Use existing durationType or default to FULL_DAY
         }));

         setLocalLeaveData(initialData);
         setLeaveData(initialData);
      } else {
         // In create mode, initialize with default values
         const initialData = dates.map((date) => ({
            date,
            durationType: 3, // Default to FULL_DAY
         }));
         setLocalLeaveData(initialData);
         setLeaveData(initialData);
      }
   }, [dates, setLeaveData, editData, isEditMode]);

   // Calculate days difference whenever leave data changes
   useEffect(() => {
      const totalDays = localLeaveData.reduce((total, item) => {
         if (item.durationType === 3) return total + 1; // Full day
         if (item.durationType === 1 || item.durationType === 2) return total + 0.5; // Half day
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
      const date = new Date(dateString);
      return date
         .toLocaleDateString("en-GB", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
         })
         .replace(/\//g, "-");
   };

   const getDurationTypeLabel = (durationType: number) => {
      switch (durationType) {
         case 1:
            return "First Half";
         case 2:
            return "Second Half";
         case 3:
            return "Full Day";
         default:
            return "Full Day";
      }
   };

   return (
      <div className="space-y-2 mt-3">
         {localLeaveData.map((item, index) => (
            <div
               key={item.date}
               className="flex items-center justify-between p-3 bg-gray-50 dark:bg-secondary/50 rounded-lg border"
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
                        <SelectItem value="3">Full Day</SelectItem>
                        <SelectItem value="1">First Half</SelectItem>
                        <SelectItem value="2">Second Half</SelectItem>
                     </SelectContent>
                  </Select>
               </div>
            </div>
         ))}
      </div>
   );
};

export default DateItem;
