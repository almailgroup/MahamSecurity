import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import clsx from 'clsx';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import React, { useState } from 'react';

type LeaveType = "First Half" | "Second Half" | "Full Day";

type StaticDate = {
  date: string;
  isWeeklyOff?: LeaveType | "";
};

type DateItemProps = {
  dates?: StaticDate[];
  setLeaveData?: (data: { date: string; leaveType: LeaveType }[]) => void;
  setDaysDifference?: (days: number) => void;
};

const leaveTypes: LeaveType[] = ["First Half", "Second Half", "Full Day"];

const staticDates: StaticDate[] = [
  { date: "2024-06-01", isWeeklyOff: "" },
  { date: "2024-06-02", isWeeklyOff: "First Half" },
  { date: "2024-06-03", isWeeklyOff: "" },
];

const DateItem: React.FC<DateItemProps> = ({
  dates = staticDates,
  setLeaveData,
  setDaysDifference,
}) => {
  const [selections, setSelections] = useState<{ date: string; leaveType: LeaveType }[]>(
    dates.map((d) => ({
      date: d.date,
      leaveType:
        d.isWeeklyOff === "First Half"
          ? "First Half"
          : d.isWeeklyOff === "Second Half"
          ? "Second Half"
          : "Full Day",
    }))
  );

  const handleLeaveTypeChange = (index: number, leaveType: LeaveType) => {
    const updated = selections.map((item, i) =>
      i === index ? { ...item, leaveType } : item
    );
    setSelections(updated);
    setLeaveData && setLeaveData(updated);
    setDaysDifference &&
      setDaysDifference(
        updated.reduce((total, item) => total + (item.leaveType === "Full Day" ? 1 : 0.5), 0)
      );
  };

  React.useEffect(() => {
    setLeaveData && setLeaveData(selections);
    setDaysDifference &&
      setDaysDifference(
        selections.reduce((total, item) => total + (item.leaveType === "Full Day" ? 1 : 0.5), 0)
      );
    // eslint-disable-next-line
  }, []);

  return (
    <ul className="border bg-[#fbfbff] dark:bg-secondary rounded-md py-1.5 flex flex-col gap-1">
      {dates.map((currentDate, index) => (
        <li key={index} className="flex items-center justify-between gap-1.5 px-2">
          <label className="text-sm text-gray-500">{currentDate.date}</label>
          <div>
            <Listbox
              value={selections[index]?.leaveType}
              disabled={
                currentDate?.isWeeklyOff === "First Half" ||
                currentDate?.isWeeklyOff === "Second Half"
              }
              onChange={(value: LeaveType) => handleLeaveTypeChange(index, value)}
            >
              <div className="relative">
                <ListboxButton
                  className={clsx(
                    "relative block w-[135px] rounded-md bg-[#FBFBFF] dark:bg-sidebar text-left text-sm border p-1 px-1.5 focus:outline-none"
                  )}
                >
                  {selections[index]?.leaveType || <span className="text-gray-400">Casual</span>}
                  {currentDate?.isWeeklyOff !== "First Half" &&
                    currentDate?.isWeeklyOff !== "Second Half" && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2">
                        <ChevronDownIcon className="size-4" />
                      </span>
                    )}
                </ListboxButton>
                <ListboxOptions className="absolute z-10 w-[135px] mt-1 rounded-lg bg-white dark:bg-secondary shadow-lg border border-gray-200 dark:border-gray-700 max-h-40 overflow-auto p-1">
                  {leaveTypes.map((type) => (
                    <ListboxOption
                      key={type}
                      value={type}
                      className="group text-dark bg-white dark:bg-sidebar my-0.5 flex cursor-pointer items-center justify-between gap-2 rounded-md p-1 select-none hover:bg-dark/5"
                    >
                      <div className="flex items-center gap-1.5">
                        <div className="text-xs font-normal">{type}</div>
                      </div>
                      <CheckIcon className="invisible size-4 group-data-[selected]:visible" />
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default DateItem;

