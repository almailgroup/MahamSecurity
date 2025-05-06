import moment from "moment";
import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Col } from "./input-group";
import { Input } from "./input";


interface DatePickerProps {
  className?: string;
  startDate: Date | null;
  endDate: Date | null;
  setStartDate: (date: Date | null) => void;
  setEndDate: (date: Date | null) => void;
  monthShow?: number;
  isClearable?: number; // 1 for false
  noMaxDate?: boolean;
  flag?:any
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
  flag
}: DatePickerProps) => {
  const onChange = (dates: [Date | null, Date | null]) => {
    const [start, end] = dates;
    setStartDate(start);
    setEndDate(end);
    // flag(0)
  };
  const currentDate = moment().toDate();

  return (
    <Col className={`w-1/3 ${className}`}>
      
        <ReactDatePicker
          monthsShown={monthShow ?? 1}
          className="w-full bg-transparent text-[#A1A1A1] placeholder-[#A1A1A1] outline-none caret-white  text-sm"
          selected={startDate}
          onChange={onChange}
          startDate={startDate}
          endDate={endDate}
          selectsRange
          isClearable={isClearable !== 1}
          dateFormat="yyyy-MM-dd"
          placeholderText="Select Date Range"
          customInput={<Input />} // This is the proper way to use a custom inp
          maxDate={noMaxDate ? undefined : currentDate}
        />
     
    </Col>
  );
};

export default DatePickerRage;
