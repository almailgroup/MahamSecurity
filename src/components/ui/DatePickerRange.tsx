import moment from "moment";
import ReactDatePicker from "react-datepicker";
import { toValidDateOrNull } from "@/helpers/timezoneHelper";
import "react-datepicker/dist/react-datepicker.css";
import { Col } from "./input-group";
import { Input } from "./input";
import { CalendarIcon } from "lucide-react"; // Or any icon you prefer
import { useRef } from "react";

interface DatePickerRangeProps {
   className?: string;
   startDate: Date | null;
   endDate: Date | null;
   setStartDate: (date: Date | null) => void;
   setEndDate: (date: Date | null) => void;
   monthShow?: number;
   isClearable?: number; // 1 for false
   noMaxDate?: boolean;
   flag?: any;
   isRange?: boolean;
   onlyFuture?: boolean;
}

const DatePickerRange = ({
   startDate,
   endDate,
   setStartDate,
   setEndDate,
   className,
   monthShow,
   isClearable,
   noMaxDate,
   flag,
   isRange = true,
   onlyFuture = false,
}: DatePickerRangeProps) => {
   const datePickerRef = useRef<ReactDatePicker>(null);
   const currentDate = moment().startOf("day").toDate();
   const safeStartDate = toValidDateOrNull(startDate);
   const safeEndDate = toValidDateOrNull(endDate);

   const onChange = (dates: [Date | null, Date | null] | Date | null) => {
      if (isRange) {
         const [start, end] = dates as [Date | null, Date | null];

         const normalizedStart = start
            ? new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0)
            : null;
         const normalizedEnd = end ? new Date(end.getFullYear(), end.getMonth(), end.getDate(), 0, 0, 0) : null;

         setStartDate(normalizedStart);
         setEndDate(normalizedEnd);
      } else {
         const selectedDate = dates as Date | null;
         if (selectedDate) {
            const normalizedDate = new Date(
               selectedDate.getFullYear(),
               selectedDate.getMonth(),
               selectedDate.getDate(),
               0,
               0,
               0 // midnight
            );
            setStartDate(normalizedDate);
         } else {
            setStartDate(null);
         }

         const normalizedDate = selectedDate
            ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 0, 0, 0)
            : null;
         setStartDate(normalizedDate);
      }
   };

   const handleIconClick = () => {
      if (datePickerRef.current) {
         datePickerRef.current.setFocus(); // opens calendar
      }
   };

   return (
      <Col className={`w-1/3 relative ${className}`}>
         <ReactDatePicker
            ref={datePickerRef}
            monthsShown={monthShow ?? 1}
            className="w-full bg-transparent text-[#A1A1A1] placeholder-[#A1A1A1] outline-none caret-white text-sm"
            selected={safeStartDate}
            onChange={onChange}
            startDate={isRange ? safeStartDate : undefined}
            endDate={isRange ? safeEndDate : undefined}
            // selectsRange={isRange || undefined}

            isClearable={isClearable !== 1}
            dateFormat="yyyy-MM-dd"
            placeholderText={isRange ? "Select Date Range" : "Select Date"}
            customInput={<Input />}
            maxDate={!noMaxDate && isRange ? currentDate : undefined}
            minDate={onlyFuture ? currentDate : undefined}
         />
         {/* Calendar icon */}
         <CalendarIcon
            onClick={handleIconClick}
            className="absolute right-3 top-2.5 text-gray-400 cursor-pointer"
            size={18}
         />
      </Col>
   );
};

export default DatePickerRange;
