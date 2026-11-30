"use client";
import { Input } from "@/components/ui/input";
import { Clock, X } from "lucide-react";
import moment from "moment";
import { FC, useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { DismissableLayerBranch } from "@radix-ui/react-dismissable-layer";
import {
   localizeDigitString,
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
   const [pickerPosition, setPickerPosition] = useState<{
      top?: number;
      bottom?: number;
      left: number;
      width: number;
   } | null>(null);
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
         return localizeDigitString(timeString, lng);
      },
      [lng]
   );

   // Convert 24-hour time to 12-hour display format with Arabic numerals
   const formatLocalizedTime = useCallback(
      (time24: string) => {
         if (!time24) return "";

         const [hours, minutes] = time24.split(":").map(Number);
         const formatted = moment({ hour: hours, minute: minutes }).format("hh:mm A");
         return localizeDigitString(formatted, lng);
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

   const handleClockClick = (e?: React.MouseEvent) => {
      e?.stopPropagation();
      e?.preventDefault();
      if (showTimePicker) {
         setShowTimePicker(false);
         return;
      }
      updatePickerPosition();
      setShowTimePicker(true);
   };

   const updatePickerPosition = useCallback(() => {
      if (!inputWrapperRef.current || typeof window === "undefined") return;

      const rect = inputWrapperRef.current.getBoundingClientRect();
      const dialog = inputWrapperRef.current.closest('[role="dialog"]');
      const containerBottom = dialog
         ? dialog.getBoundingClientRect().bottom
         : window.innerHeight;
      const containerTop = dialog ? dialog.getBoundingClientRect().top : 0;
      const spaceBelow = containerBottom - rect.bottom;
      const spaceAbove = rect.top - containerTop;
      const openAbove = spaceBelow < PICKER_HEIGHT && spaceAbove >= spaceBelow;

      setPickerPosition({
         left: rect.left,
         width: rect.width,
         ...(openAbove
            ? { bottom: window.innerHeight - rect.top + 4 }
            : { top: rect.bottom + 4 }),
      });
   }, []);

   const getPortalContainer = useCallback((): HTMLElement => {
      return typeof document !== "undefined" ? document.body : (null as unknown as HTMLElement);
   }, []);

   const handleClickOutside = useCallback((e: MouseEvent) => {
      const target = e.target as Node;
      if (inputWrapperRef.current?.contains(target)) return;
      if (timePickerRef.current?.contains(target)) return;
      setShowTimePicker(false);
   }, []);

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

   // Reposition picker on scroll/resize so it stays aligned in modals
   useEffect(() => {
      if (!showTimePicker) return;

      updatePickerPosition();
      window.addEventListener("scroll", updatePickerPosition, true);
      window.addEventListener("resize", updatePickerPosition);

      return () => {
         window.removeEventListener("scroll", updatePickerPosition, true);
         window.removeEventListener("resize", updatePickerPosition);
      };
   }, [showTimePicker, updatePickerPosition]);

   // Close picker when clicking outside (use click so picker selections register first)
   useEffect(() => {
      if (!showTimePicker) return;

      document.addEventListener("click", handleClickOutside, true);

      return () => {
         document.removeEventListener("click", handleClickOutside, true);
      };
   }, [showTimePicker, handleClickOutside]);

   // Generate arrays for scrollable columns with Arabic numerals
   const hours = useMemo(
      () =>
         Array.from({ length: 12 }, (_, i) => ({
            value: i + 1,
            display: localizeDigitString((i + 1).toString().padStart(2, "0"), lng),
         })),
      [lng]
   );

   const minutes = useMemo(
      () =>
         Array.from({ length: 60 }, (_, i) => ({
            value: i,
            display: localizeDigitString(i.toString().padStart(2, "0"), lng),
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

   // Radix Dialog scroll-lock blocks wheel on body-portaled pickers; scroll manually.
   const handleColumnWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.scrollTop += e.deltaY;
   }, []);

   const pickerPanel = showTimePicker && pickerPosition ? (
      <DismissableLayerBranch
         ref={timePickerRef}
         className="fixed z-[200] bg-popover text-popover-foreground border border-border rounded-lg shadow-custom-shadow overflow-hidden pointer-events-auto"
         style={{
            left: pickerPosition.left,
            width: pickerPosition.width,
            top: pickerPosition.top,
            bottom: pickerPosition.bottom,
         }}
         onPointerDown={(e) => e.stopPropagation()}
         onMouseDown={(e) => e.stopPropagation()}
         onWheel={(e) => e.stopPropagation()}
      >
         {/* Header */}
         <div className="px-4 py-3 border-b border-border bg-muted/30">
            <div className="text-lg font-mono mt-1 text-foreground font-semibold">
               {formatLocalizedTime(`${selectedHour}:${selectedMinute}`)}
            </div>
         </div>

         {/* Time Picker Columns */}
         <div
            className={`flex min-h-0 bg-popover ${isRTL ? "flex-row-reverse" : ""}`}
            style={{ height: "200px" }}
         >
            {/* Hours Column */}
            <div
               className="flex-1 min-h-0 overflow-y-auto theme-scrollbar overscroll-contain"
               onWheel={handleColumnWheel}
            >
               {hours.map((hour) => (
                  <div
                     key={hour.value}
                     className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${
                        selectedHour === hour.value
                           ? "bg-primary text-white font-medium"
                           : "hover:bg-muted text-muted-foreground hover:text-foreground"
                     }`}
                     onMouseDown={(e) => e.stopPropagation()}
                     onClick={() => setSelectedHour(hour.value)}
                  >
                     {hour.display}
                  </div>
               ))}
            </div>

            {/* Minutes Column */}
            <div
               className="flex-1 min-h-0 overflow-y-auto theme-scrollbar overscroll-contain border-l border-border"
               onWheel={handleColumnWheel}
            >
               {minutes.map((minute) => (
                  <div
                     key={minute.value}
                     className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${
                        selectedMinute === minute.value
                           ? "bg-primary text-white font-medium"
                           : "hover:bg-muted text-muted-foreground hover:text-foreground"
                     }`}
                     onMouseDown={(e) => e.stopPropagation()}
                     onClick={() => setSelectedMinute(minute.value)}
                  >
                     {minute.display}
                  </div>
               ))}
            </div>

            {/* AM/PM Column */}
            <div
               className="flex-1 min-h-0 overflow-y-auto theme-scrollbar overscroll-contain border-l border-border"
               onWheel={handleColumnWheel}
            >
               {periods.map((period) => (
                  <div
                     key={period.value}
                     className={`px-3 py-2 text-center cursor-pointer border-b border-border text-sm ${
                        selectedPeriod === period.value
                           ? "bg-primary text-white font-medium"
                           : "hover:bg-muted text-muted-foreground hover:text-foreground"
                     }`}
                     onMouseDown={(e) => e.stopPropagation()}
                     onClick={() => setSelectedPeriod(period.value)}
                  >
                     {period.display}
                  </div>
               ))}
            </div>
         </div>

         {/* Footer Buttons */}
         <div
            className={`flex ${isRTL ? "flex-row-reverse" : ""} justify-between p-3 bg-muted/30 border-t border-border`}
         >
            <button
               type="button"
               onClick={handleClearTime}
               className="px-4 py-1.5 text-sm font-medium text-destructive hover:bg-destructive/10 rounded-md transition-colors"
            >
               {t("date_time_picker.clear") || "CLEAR"}
            </button>
            <div className={`flex gap-2 ${isRTL ? "flex-row-reverse" : ""}`}>
               <button
                  type="button"
                  onClick={handleCancel}
                  className="px-4 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors"
               >
                  {t("date_time_picker.cancel") || "CANCEL"}
               </button>
               <button
                  type="button"
                  onClick={handleOK}
                  className="px-4 py-1.5 text-sm font-medium text-primary dark:text-white hover:bg-primary/10 dark:hover:bg-white/10 rounded-md transition-colors"
               >
                  {t("date_time_picker.ok") || "OK"}
               </button>
            </div>
         </div>
      </DismissableLayerBranch>
   ) : null;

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
                  />
               )}
               <Clock
                  className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                  onClick={handleClockClick}
               />
            </div>

            {typeof document !== "undefined" && pickerPanel
               ? createPortal(pickerPanel, getPortalContainer())
               : null}
         </div>
      </div>
   );
};

export default TimeInput;
