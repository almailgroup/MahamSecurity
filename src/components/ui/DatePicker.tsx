import moment from "moment-timezone";
import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Col } from "./input-group";
import { Input } from "./input";
import { CalendarIcon } from "lucide-react";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { resolveDateFnsLocale } from "@/utils/dateFnsLocale";
import { useEffect, useMemo, useRef, forwardRef } from "react";
import { createPortal } from "react-dom";
import { localizeDigitString } from "@/utils/numeralUtils";
import { getTimezoneTodayLocalDate, normalizePickerCalendarDate, toValidDateOrNull } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";

interface DatePickerProps {
   className?: string;
   startDate: Date | null;
   endDate: Date | null;
   setStartDate: (date: Date | null) => void;
   setEndDate: (date: Date | null) => void;
   monthShow?: number;
   isClearable?: number; // 1 for false
   noMaxDate?: boolean;
   flag?: any;
   /** IANA timezone string (e.g. "Asia/Kolkata"). Used to compute today's date correctly. */
   timezone?: string;
   isRange?: boolean;
   placeholderText?: string;
   compactHeight?: boolean;
   inputClassName?: string;
}

const DatePickerRage = ({
   startDate,
   endDate,
   setStartDate,
   setEndDate,
   className,
   monthShow,
   isClearable,
   noMaxDate,
   flag,
   timezone,
   isRange = true,
   placeholderText,
   compactHeight = false,
   inputClassName,
}: DatePickerProps) => {
   const datePickerRef = useRef<ReactDatePicker>(null);

   const onRangeChange = (dates: [Date | null, Date | null]) => {
      const [start, end] = dates;
      setStartDate(normalizePickerCalendarDate(start));
      setEndDate(normalizePickerCalendarDate(end));
   };

   const onSingleChange = (date: Date | null) => {
      setStartDate(normalizePickerCalendarDate(date));
   };

   const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
   const currentDate = getTimezoneTodayLocalDate(tz);
   const safeStartDate = toValidDateOrNull(startDate);
   const safeEndDate = toValidDateOrNull(endDate);

   // Use highlightDates with a custom class so only the timezone-correct today is highlighted.
   // The library's built-in today (react-datepicker__day--today) is neutralised in globals.css.
   const highlightDates = useMemo(() => [{ "tz-today": [currentDate] }], [currentDate.getTime()]);

   const params = useParams() as { lng: string };
   const { lng } = params;
   const { t } = useTranslation(lng, "validations");
   const dateFnsLocale = useMemo(() => resolveDateFnsLocale(lng), [lng]);

   useEffect(() => {
      if (lng === "en") return;

      const localizeCalendarDigits = () => {
         document.querySelectorAll(".react-datepicker__day").forEach((el) => {
            if (el.textContent) el.textContent = localizeDigitString(el.textContent, lng);
         });
         document.querySelectorAll(".react-datepicker__current-month, .react-datepicker__day-name").forEach((el) => {
            if (el.textContent) el.textContent = localizeDigitString(el.textContent, lng);
         });
      };

      const interval = setInterval(localizeCalendarDigits, 50);
      return () => clearInterval(interval);
   }, [lng, safeStartDate, safeEndDate]);

   const LocalizedDateInput = useMemo(() => {
      const Component = forwardRef<HTMLInputElement, React.ComponentProps<typeof Input>>(
         ({ value, ...inputProps }, ref) => (
            <Input
               ref={ref}
               {...inputProps}
               value={value ? localizeDigitString(String(value), lng) : ""}
            />
         )
      );
      Component.displayName = "LocalizedDateInput";
      return Component;
   }, [lng]);

   const handleIconClick = () => {
      datePickerRef.current?.setFocus();
   };

   const pickerClassName =
      "w-full bg-transparent text-muted-foreground placeholder:text-muted-foreground outline-none caret-foreground text-sm";
   const resolvedPlaceholder =
      placeholderText ??
      (isRange ? t("common.select_date_range") : t("common.select_date"));
   const resolvedMaxDate = noMaxDate ? undefined : currentDate;
   const popperProps = {
      popperClassName: "react-datepicker-popper-elevated",
      popperPlacement: "bottom-start" as const,
      popperContainer: ({ children }: { children?: React.ReactNode }) =>
         typeof document !== "undefined"
            ? createPortal(children, document.body)
            : children,
   };

   return (
      <Col className={cn("w-full relative", className)}>
         {isRange ? (
            <ReactDatePicker
               ref={datePickerRef}
               locale={dateFnsLocale}
               monthsShown={monthShow ?? 1}
               className={pickerClassName}
               selected={safeStartDate}
               onChange={onRangeChange}
               startDate={safeStartDate}
               endDate={safeEndDate}
               selectsRange
               isClearable={isClearable !== 1}
               dateFormat="yyyy-MM-dd"
               placeholderText={resolvedPlaceholder}
               customInput={<LocalizedDateInput className={inputClassName ?? "h-10 w-full text-sm px-4"} />}
               maxDate={resolvedMaxDate}
               highlightDates={highlightDates}
               {...popperProps}
            />
         ) : (
            <ReactDatePicker
               ref={datePickerRef}
               locale={dateFnsLocale}
               monthsShown={monthShow ?? 1}
               className={pickerClassName}
               selected={safeStartDate}
               onChange={onSingleChange}
               isClearable={isClearable !== 1}
               dateFormat="yyyy-MM-dd"
               placeholderText={resolvedPlaceholder}
               customInput={<LocalizedDateInput className={inputClassName ?? "h-10 w-full text-sm px-4 pe-10"} />}
               maxDate={resolvedMaxDate}
               highlightDates={highlightDates}
               {...popperProps}
            />
         )}
         {!isRange && (
            <CalendarIcon
               onClick={handleIconClick}
               className="absolute end-3 top-2.5 cursor-pointer text-muted-foreground hover:text-primary"
               size={18}
            />
         )}
      </Col>
   );
};

export default DatePickerRage;
