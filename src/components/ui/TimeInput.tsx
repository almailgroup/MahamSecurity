"use client";
import { Input } from "@/components/ui/input";
import { Clock, X } from "lucide-react";
import moment from "moment";
import { FC, useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
   convertToArabicNumerals,
   convertToEnglishNumerals,
   getLocalizedPeriods,
   localizePeriod,
} from "@/utils/numeralUtils";
import { isRtlLanguage } from "@/i18n/settings";

// Custom Time Input Component
const TimeInput: FC<{
   value: string;
   onChange: (value: string) => void;
   placeholder?: string;
   label?: string;
   t: (key: string) => string;
   lng: string;
}> = ({ value, onChange, placeholder = "HH:MM", label, t, lng }) => {
   const [showTimePicker, setShowTimePicker] = useState(false);
   const [openAbove, setOpenAbove] = useState(false);
   const [selectedHour, setSelectedHour] = useState(12);
   const [selectedMinute, setSelectedMinute] = useState(0);
   const [selectedPeriod, setSelectedPeriod] = useState("AM");
   const timePickerRef = useRef<HTMLDivElement>(null);
   const inputWrapperRef = useRef<HTMLDivElement>(null);

   const PICKER_HEIGHT = 320;

   const isRTL = isRtlLanguage(lng);

   // Convert 24-hour time to 12-hour display format with Arabic numerals
   const convertTo12Hour = useCallback(
      (time24: string) => {
         if (!time24) return "";

         const [hours, minutes] = time24.split(":").map(Number);
         let hour12 = hours;
         let period = "AM";

         if (hours === 0) {
            hour12 = 12;
            period = "AM";
         } else if (hours === 12) {
            hour12 = 12;
            period = "PM";
         } else if (hours > 12) {
            hour12 = hours - 12;
            period = "PM";
         } else {
            period = "AM";
         }

         const localizedPeriod = localizePeriod(period, lng);
         const timeString = `${hour12.toString().padStart(2, "0")}:${minutes
            .toString()
            .padStart(2, "0")} ${localizedPeriod}`;
         return convertToArabicNumerals(timeString, lng);
      },
      [lng]
   );

   // Convert 24-hour time to 12-hour display format with Arabic numerals
   const formatLocalizedTime = useCallback(
      (time24: string) => {
         if (!time24) return "";

         const [hours, minutes] = time24.split(":").map(Number);
         const formatted = moment({ hour: hours, minute: minutes }).format("hh:mm A");
         return convertToArabicNumerals(formatted, lng);
      },
      [lng]
   );

   // Initialize values from prop
   useEffect(() => {
      if (value) {
         const [hours, minutes] = value.split(":").map(Number);

         if (hours === 0) {
            setSelectedHour(12);
            setSelectedPeriod("AM");
         } else if (hours === 12) {
            setSelectedHour(12);
            setSelectedPeriod("PM");
         } else if (hours > 12) {
            setSelectedHour(hours - 12);
            setSelectedPeriod("PM");
         } else {
            setSelectedHour(hours);
            setSelectedPeriod("AM");
         }
         setSelectedMinute(minutes || 0);
      }
   }, [value]);

   const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      let inputValue = e.target.value;

      // Convert Arabic numerals to English for processing
      const englishValue = convertToEnglishNumerals(inputValue, lng);

      // Remove any non-digit characters except colon
      const cleanedValue = englishValue.replace(/[^\d:]/g, "");

      // Auto-format as user types
      let formattedValue = cleanedValue;
      if (cleanedValue.length === 2 && !cleanedValue.includes(":")) {
         formattedValue += ":";
      }

      // Limit to HH:MM format
      if (formattedValue.length <= 5) {
         onChange(formattedValue);
      }
   };

   const handleBlur = () => {
      // Validate and format on blur
      if (value) {
         const timeParts = value.split(":");
         if (timeParts.length === 2) {
            let hours = parseInt(timeParts[0]) || 0;
            let minutes = parseInt(timeParts[1]) || 0;

            // Ensure valid time ranges
            hours = Math.min(23, Math.max(0, hours));
            minutes = Math.min(59, Math.max(0, minutes));

            const formattedTime = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
            onChange(formattedTime);
         }
      }
   };

   const handleClockClick = () => {
      if (!showTimePicker && inputWrapperRef.current) {
         const rect = inputWrapperRef.current.getBoundingClientRect();
         const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
         setOpenAbove(spaceBelow < PICKER_HEIGHT);
      }
      setShowTimePicker(!showTimePicker);
   };

   const handleClearTime = (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange("");
      setShowTimePicker(false);
      // Reset to default values
      setSelectedHour(12);
      setSelectedMinute(0);
      setSelectedPeriod("AM");
   };

   const handleOK = () => {
      let hour24 = selectedHour;
      if (selectedPeriod === "AM" && selectedHour === 12) {
         hour24 = 0;
      } else if (selectedPeriod === "PM" && selectedHour !== 12) {
         hour24 = selectedHour + 12;
      }

      const formattedTime = `${hour24.toString().padStart(2, "0")}:${selectedMinute.toString().padStart(2, "0")}`;
      onChange(formattedTime);
      setShowTimePicker(false);
   };

   const handleCancel = () => {
      setShowTimePicker(false);
   };

   const handleClickOutside = (e: MouseEvent) => {
      if (timePickerRef.current && !timePickerRef.current.contains(e.target as Node)) {
         setShowTimePicker(false);
      }
   };

   // Add event listener for clicking outside
   useEffect(() => {
      if (showTimePicker) {
         document.addEventListener("mousedown", handleClickOutside);
      } else {
         document.removeEventListener("mousedown", handleClickOutside);
      }

      return () => {
         document.removeEventListener("mousedown", handleClickOutside);
      };
   }, [showTimePicker]);

   // Generate arrays for scrollable columns with Arabic numerals
   const hours = useMemo(
      () =>
         Array.from({ length: 12 }, (_, i) => ({
            value: i + 1,
            display: convertToArabicNumerals((i + 1).toString().padStart(2, "0"), lng),
         })),
      [lng]
   );

   const minutes = useMemo(
      () =>
         Array.from({ length: 60 }, (_, i) => ({
            value: i,
            display: convertToArabicNumerals(i.toString().padStart(2, "0"), lng),
         })),
      [lng]
   );

   const periods = useMemo(() => {
      const localizedPeriods = getLocalizedPeriods(lng);
      return Object.entries(localizedPeriods).map(([key, value]) => ({
         value: key,
         display: value,
      }));
   }, [lng]);
   // const periods =
   //     lng === "ar"
   //         ? [moment().locale("ar").format("A"), moment().locale("ar").add(12, "hours").format("A")]
   //         : ["AM", "PM"];

   return (
      <div className="relative">
         <label className="block text-sm font-medium mb-2">{label}</label>
         <div ref={inputWrapperRef} className="relative">
            <Input
               type="text"
               value={convertTo12Hour(value)}
               // value={formatLocalizedTime(value)}
               onChange={handleTimeChange}
               onBlur={handleBlur}
               placeholder={placeholder}
               className={`${isRTL ? "ps-20" : "pe-20"} cursor-pointer ${isRTL ? "text-right" : "text-left"}`}
               maxLength={5}
               readOnly
               onClick={handleClockClick}
               dir={isRTL ? "rtl" : "ltr"}
            />
            <div
               className={`absolute ${isRTL ? "start-3" : "end-3"
                  } top-1/2 transform -translate-y-1/2 flex items-center gap-1`}
            >
               {value && (
                  <X
                     className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-red-500 transition-colors"
                     onClick={handleClearTime}
                  // title="Clear time"
                  />
               )}
               <Clock
                  className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                  onClick={handleClockClick}
               // title="Select time"
               />
            </div>

            {showTimePicker && (
               <div
                  ref={timePickerRef}
                  className={`absolute left-0 z-50 bg-popover text-popover-foreground border border-border rounded-lg shadow-custom-shadow overflow-hidden w-full ${openAbove ? "bottom-full mb-1" : "top-full mt-1"
                     }`}
               >
                  {/* Header */}
                  <div className="px-4 py-3 border-b border-border bg-muted/30">
                     <div className="text-lg font-mono mt-1 text-foreground font-semibold">
                        {formatLocalizedTime(`${selectedHour}:${selectedMinute}`)}
                     </div>
                  </div>

                  {/* Time Picker Columns */}
                  <div
                     className={`flex bg-popover ${isRTL ? "flex-row-reverse" : ""}`}
                     style={{ height: "200px" }}
                  >
                     {/* Hours Column */}
                     <div className="flex-1 overflow-y-auto theme-scrollbar">
                        {hours.map((hour) => (
                           <div
                              key={hour.value}
                              className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${selectedHour === hour.value
                                    ? "bg-primary text-white font-medium"
                                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                 }`}
                              onClick={() => setSelectedHour(hour.value)}
                           >
                              {hour.display}
                           </div>
                        ))}
                     </div>

                     {/* Minutes Column */}
                     <div className="flex-1 overflow-y-auto theme-scrollbar border-l border-border">
                        {minutes.map((minute) => (
                           <div
                              key={minute.value}
                              className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${selectedMinute === minute.value
                                    ? "bg-primary text-white font-medium"
                                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                 }`}
                              onClick={() => setSelectedMinute(minute.value)}
                           >
                              {minute.display}
                           </div>
                        ))}
                     </div>

                     {/* AM/PM Column */}
                     <div className="flex-1 overflow-y-auto theme-scrollbar border-l border-border">
                        {periods.map((period) => (
                           <div
                              key={period.value}
                              className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${selectedPeriod === period.value
                                    ? "bg-primary text-white font-medium"
                                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                 }`}
                              onClick={() => setSelectedPeriod(period.value)}
                           >
                              {period.display}
                           </div>
                        ))}
                     </div>
                  </div>

                  {/* Footer Buttons */}
                  <div
                     className={`flex ${isRTL ? "flex-row-reverse" : ""
                        } justify-between p-3 bg-muted/30 border-t border-border`}
                  >
                     <button
                        onClick={handleClearTime}
                        className="px-4 py-1.5 text-sm font-medium text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                     >
                        {t("date_time_picker.clear") || "CLEAR"}
                     </button>
                     <div className={`flex gap-2 ${isRTL ? "flex-row-reverse" : ""}`}>
                        <button
                           onClick={handleCancel}
                           className="px-4 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors"
                        >
                           {t("date_time_picker.cancel") || "CANCEL"}
                        </button>
                        <button
                           onClick={handleOK}
                           className="px-4 py-1.5 text-sm font-medium text-primary dark:text-white hover:bg-primary/10 dark:hover:bg-white/10 rounded-md transition-colors"
                        >
                           {t("date_time_picker.ok") || "OK"}
                        </button>
                     </div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
};

export default TimeInput;
