'use client';
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react";
import clsx from "clsx";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import moment from "moment";
import { useState } from "react";
import AttendanceListItem from "./AttendanceListItem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const getDatesForMonth = (year: any, month: any) => {
  const startDate = moment(`${year}-${month}-01`);
  const endDate = moment().isSame(startDate, "month")
    ? moment()
    : startDate.clone().endOf("month");
  const dates = [];
  for (let date = startDate; date <= endDate; date.add(1, "days")) {
    dates.push(date.clone().format("YYYY-MM-DD"));
  }
  return dates;
};

const monthList = [
  { id: 1, name: "Jan" },
  { id: 2, name: "Feb" },
  { id: 3, name: "Mar" },
  { id: 4, name: "Apr" },
  { id: 5, name: "May" },
  { id: 6, name: "Jun" },
  { id: 7, name: "Jul" },
  { id: 8, name: "Aug" },
  { id: 9, name: "Sep" },
  { id: 10, name: "Oct" },
  { id: 11, name: "Nov" },
  { id: 12, name: "Dec" },
];

const yearList = [
  { id: 2022, name: "2022" },
  { id: 2023, name: "2023" },
  { id: 2024, name: "2024" },
];

const AttendanceList = () => {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [selectYear, setSelectYear] = useState(currentYear.toString());
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [loader, setLoader] = useState(false)
  const [attendanceData, setAttendanceData] = useState([]);


  // const yearList = generateYearList(currentYear - 2, currentYear);

  const datesForSelectedMonth = getDatesForMonth(selectYear, selectedMonth);

  const sortedDates = datesForSelectedMonth.sort((a, b) =>
    moment(b).diff(moment(a))
  );

  const handleYearChange = (newYear: any) => {
    setSelectYear(newYear);
    if (parseInt(newYear) === currentYear) {
      setSelectedMonth(currentMonth);
    } else {
      setSelectedMonth(12);
    }
  };


  // const fetchAttendance = async (year:any, month:any) => {
  //   const { data } = await API.get(`/timer/report/monthly?month=${month}&year=${year}&userId=${userId}`);
  //   const today = moment().startOf('day');
  //   return data?.data
  //     ?.filter((item:any) => moment(item.date).isSameOrBefore(today))
  //     .sort((a:any, b:any) => moment(b.date).diff(moment(a.date))) || [];
  // };

  // const { data: attendanceDatas, isLoading } = useQuery({
  //   queryKey: ["attendance", selectYear, selectedMonth],
  //   queryFn: () => fetchAttendance(selectYear, selectedMonth),
  //   keepPreviousData: true,
  // });
  // useEffect(() => {
  //   fetchAttandance();
  // }, [selectedMonth, selectYear]);

  return (
    <Card className="border-solid">
      <div className="flex flex-col h-full overflow-hidden">
        <CardHeader className="py-2 xl:py-4 border-b">
          <CardTitle>User Attandance</CardTitle>
        </CardHeader>
        <CardContent className="px-2 xl:px-4">
          <div className="flex items-center justify-end sm:flex-row flex-col-reverse gap-2 pb-5">
            <div className="flex items-center gap-2 overflow-auto hidden-scrollbar">
              {monthList.map((month) => (
                <Button
                  size={'sm'}
                  key={month.id}
                  className={clsx(
                    "text-primary hover:text-white shadow-none",
                    selectedMonth === month.id
                      ? "bg-primary text-white"
                      : "bg-[#e3e4f5] text-primary"
                  )}
                  onClick={() => setSelectedMonth(month.id)}
                >
                  {month.name}
                </Button>
              ))}
            </div>
            <Listbox value={selectYear} onChange={setSelectYear}>
              <ListboxButton
                className={clsx(
                  "relative block rounded-lg bg-white/5 border border-border text-left text-sm/6 w-[150px] p-2 py-1.5 flex-shrink-0",
                  "focus:outline-none"
                )}
              >
                {selectYear}
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  <ChevronDownIcon className="size-4" />
                </span>
              </ListboxButton>
              <ListboxOptions
                anchor="bottom"
                transition
                className={clsx(
                  "w-[150px] rounded-xl shadow-custom border bg-white p-1",
                  "transition duration-100 ease-in"
                )}
              >
                {yearList.map((year) => (
                  <ListboxOption
                    key={year.id}
                    value={year.name}
                    className="group text-dark bg-white flex cursor-pointer items-center justify-between gap-2 rounded-md py-1.5 px-2 select-none hover:bg-primary/10 data-[selected]:bg-primary/20"
                  >
                    <div className="flex items-center gap-1.5">
                      <div className="text-xs font-medium">{year.name}</div>
                    </div>
                    <CheckIcon className="invisible size-4 text-primary group-data-[selected]:visible" />
                  </ListboxOption>
                ))}
              </ListboxOptions>
            </Listbox>
          </div>

          <div className="flex-grow overflow-hidden">
            <div className="h-full overflow-auto">
              <div className="h-full flex flex-col min-w-[960px]">
                <div className="header w-full flex gap-2 bg-primary/5 border border-[#ECEDFF] text-primary font-semibold text-sm rounded-md py-1.5">
                  <div className="w-[20%] px-3.5">Date</div>
                  <div className="w-[35%]"> Attendance Visual </div>
                  <div className="w-[15%]">Effective Hours</div>
                  <div className="w-[15%]">Gross Hours</div>
                  <div className="w-[15%]">Break Duration</div>
                  <div className="w-[10%]">Arrival</div>
                  <div className="w-[5%]">Log</div>
                </div>
                <div className="h-full flex-grow overflow-y-auto">
                  {/* Static attendance rows */}
                  <AttendanceListItem />
                  <AttendanceListItem />
                  <AttendanceListItem />
                  <AttendanceListItem />
                  <AttendanceListItem />
                  <div className={`body w-full flex gap-2 text-muted border-b border-border cursor-pointer text-sm font-medium hover:bg-primary/5 relative justify-center items-center`}>
                    <p className="text-xl font-bold text-gray-400 text-center mt-10 mb-10">No Attendance Found</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
};

export default AttendanceList;
