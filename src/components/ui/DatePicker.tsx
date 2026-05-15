import moment from "moment-timezone";
import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Col } from "./input-group";
import { Input } from "./input";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { arSA, enUS } from "date-fns/locale";
import { useEffect, useMemo } from "react";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone, getTimezoneCurrentDate } from "@/helpers/timezoneHelper";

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
}: DatePickerProps) => {
   const onChange = (dates: [Date | null, Date | null]) => {
      const [start, end] = dates;
      setStartDate(start);
      setEndDate(end);
   };

   // Compute "today" in the company timezone so maxDate and the today highlight are correct
   const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
   const todayYmd = formatDateInTimezone(getTimezoneCurrentDate(tz), tz, "YYYY-MM-DD");
   const currentDate = new Date(todayYmd + "T00:00:00");

   // Use highlightDates with a custom class so only the timezone-correct today is highlighted.
   // The library's built-in today (react-datepicker__day--today) is neutralised in globals.css.
   const highlightDates = useMemo(
      () => [{ "tz-today": [currentDate] }],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [todayYmd]
   );

   const params = useParams() as { lng: string };
   const { lng } = params;
   const { t } = useTranslation(lng, "validations");

   useEffect(() => {
      if (lng === "ar") {
         const interval = setInterval(() => {
            document.querySelectorAll(".react-datepicker__day").forEach((el) => {
               if (el.textContent) el.textContent = convertToArabicNumerals(el.textContent, lng);
            });
            document.querySelectorAll(".react-datepicker__current-month, .react-datepicker__day-name").forEach((el) => {
               if (el.textContent) el.textContent = convertToArabicNumerals(el.textContent, lng);
            });
         }, 50);
         return () => clearInterval(interval);
      }
   }, [lng, startDate, endDate]);

   return (
      <Col className={`w-1/3 ${className}`}>
         <ReactDatePicker
            locale={lng === "ar" ? arSA : enUS}
            monthsShown={monthShow ?? 1}
            className="w-90 bg-transparent text-[#A1A1A1] placeholder-[#A1A1A1] outline-none caret-white text-sm"
            selected={startDate}
            onChange={onChange}
            startDate={startDate}
            endDate={endDate}
            selectsRange
            isClearable={isClearable !== 1}
            dateFormat="yyyy-MM-dd"
            placeholderText={t("common.select_date_range")}
            customInput={<Input />}
            maxDate={noMaxDate ? undefined : currentDate}
            highlightDates={highlightDates}
         />
      </Col>
   );
};

export default DatePickerRage;
