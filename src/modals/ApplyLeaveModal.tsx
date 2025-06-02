import React, { useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { X, Loader2, Timer, CheckIcon, ChevronDownIcon } from "lucide-react";
import clsx from "clsx";
import DateItem from "@/pages/DateItem";
import { Button } from "@/components/ui/button";
import DatePicker from "react-datepicker";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';

type LeaveType = "Paid" | "Unpaid" | "Floater" | "CompsOff";
type LeaveOption = { type: LeaveType; available: number | string };
type StaticDate = { date: string; isWeeklyOff?: string };

const leaveTypes: LeaveOption[] = [
    { type: "Paid", available: 5 },
    { type: "Unpaid", available: "∞" },
    { type: "Floater", available: 2 },
    { type: "CompsOff", available: 1 },
];

const staticDates: StaticDate[] = [
    { date: "2024-06-01", isWeeklyOff: "" },
    { date: "2024-06-02", isWeeklyOff: "First Half" },
    { date: "2024-06-03", isWeeklyOff: "" },
];

type ApplyLeaveModalProps = {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
};

const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({ isOpen, setIsOpen }) => {
    const [loading, setLoading] = useState(false);
    const [leaveType, setLeaveType] = useState<LeaveType>("Paid");
    const [reason, setReason] = useState<string>("");
    const [status, setStatus] = useState<"Fullday" | "Custom">("Fullday");
    const [daysDifference, setDaysDifference] = useState<number>(3);
    const [leaveData, setLeaveData] = useState<{ date: string; leaveType: string }[]>([]);

    const handleClose = () => setIsOpen(false);

    return (
        <Dialog open={isOpen} as="div" className="relative z-10 focus:outline-none" onClose={handleClose}>
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto bg-black/40">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel className="w-full max-w-md rounded-xl bg-white dark:bg-sidebar backdrop-blur-2xl">
                        <DialogTitle as="h3" className="text-base rounded-t-xl font-medium text-dark bg-forground px-4 py-2 flex justify-between border-b border-primary/50">
                            <p className="text-xl text-primary font-semibold py-1 px-1">Apply Leave</p>
                            <span className="cursor-pointer mt-1.5" onClick={handleClose}>
                                <X className="text-black/70 dark:text-white" />
                            </span>
                        </DialogTitle>
                        <div>
                            <form
                                onSubmit={e => {
                                    e.preventDefault();
                                    setLoading(true);
                                    setTimeout(() => {
                                        setLoading(false);
                                        setIsOpen(false);
                                    }, 1000);
                                }}
                            >
                                <div className="p-4 max-h-[500px] overflow-auto">
                                    <div className="w-full flex items-center justify-between bg-[#fbfbff] dark:bg-secondary gap-2.5 sm:gap-4  border rounded-lg p-2 mb-2.5">
                                        <div className="flex items-start flex-col">
                                            <label className="text-sm text-gray-500 mb-1">From</label>
                                            <DatePicker
                                                selected={new Date("2024-06-01")}
                                                onChange={() => { }}
                                                placeholderText="Select Date"
                                                dateFormat="dd MMM yyyy"
                                                className="w-full text-sm focus:outline-none border p-1 rounded dark:bg-sidebar"
                                            />
                                        </div>
                                        <p className="bg-[#EAECF0] dark:bg-primary/60 text-xs py-1 px-1.5 rounded-md inline-block flex-shrink-0">{daysDifference} days</p>
                                        <div className="flex items-end flex-col">
                                            <label className="text-sm text-gray-500 mb-1">To</label>
                                            <DatePicker
                                                selected={new Date("2024-06-03")}
                                                onChange={() => { }}
                                                placeholderText="Select Date"
                                                dateFormat="dd MMM yyyy"
                                                className="w-full text-end text-sm focus:outline-none border p-1 rounded dark:bg-sidebar"
                                            />
                                        </div>
                                    </div>
                                    <div className="mb-2.5">
                                        <div className="relative">
                                            <Listbox value={leaveType} onChange={setLeaveType}>
                                                <div className="relative">
                                                    <ListboxButton
                                                        className={clsx(
                                                            "block w-full rounded-lg bg-[#FBFBFF] dark:bg-secondary text-left text-sm border py-3.5 px-4 focus:outline-none"
                                                        )}
                                                    >
                                                        {leaveType
                                                            ? `${leaveType} (${leaveTypes.find(t => t.type === leaveType)?.available} days available)`
                                                            : <span className="text-gray-400">Select Leave Type</span>
                                                        }
                                                        <span className="absolute right-3 top-1/2 -translate-y-1/2">
                                                            <ChevronDownIcon className="size-4" />
                                                        </span>
                                                    </ListboxButton>
                                                    <ListboxOptions className="absolute z-10 w-full mt-1 rounded-lg bg-white dark:bg-secondary shadow-lg border border-gray-200 dark:border-gray-700 max-h-40 overflow-auto p-1.5">
                                                        {leaveTypes.map((type) => (
                                                            <ListboxOption
                                                                key={type.type}
                                                                value={type.type}
                                                                className="group my-0.5 text-dark dark:bg-sidebar flex cursor-pointer items-center justify-between gap-2 rounded-md py-1.5 px-2 select-none hover:bg-dark/5"
                                                            >
                                                                <div className="flex items-center gap-1.5">
                                                                    <div className="text-xs font-medium">{type.type}</div>
                                                                    <div className="text-xs text-gray-500">({type.available} days available)</div>
                                                                </div>
                                                                <CheckIcon className="invisible size-4 group-data-[selected]:visible" />
                                                            </ListboxOption>
                                                        ))}
                                                    </ListboxOptions>
                                                </div>
                                            </Listbox>
                                        </div>
                                    </div>
                                    <div className="mb-2.5">
                                        <div className="bg-[#EAECF0] dark:bg-secondary rounded-md inline-flex gap-1 p-1">
                                            <Button
                                                type="button"
                                                className={`p-1 px-3 border rounded text-sm h-auto text-gray-500 hover:text-white shadow-none ${status === "Fullday" ? "bg-white dark:bg-primary/60 dark:text-white" : "bg-transparent"}`}
                                                onClick={() => setStatus("Fullday")}
                                            >
                                                Full days
                                            </Button>
                                            <Button
                                                type="button"
                                                className={`p-1 px-3 border rounded text-sm h-auto text-gray-500 hover:text-white shadow-none ${status === "Custom" ? "bg-white dark:bg-primary/60 dark:text-white" : "bg-transparent"}`}
                                                onClick={() => setStatus("Custom")}
                                            >
                                                Custom
                                            </Button>
                                        </div>
                                        <div className="mt-1.5">
                                            {status === "Custom" && (
                                                <DateItem
                                                    dates={staticDates}
                                                    setLeaveData={setLeaveData}
                                                    setDaysDifference={setDaysDifference}
                                                />
                                            )}
                                            <div className="flex items-center gap-1 pt-1.5">
                                                <span>
                                                    <Timer className="h-5 w-5 text-gray-500" />
                                                </span>
                                                <p className="text-sm text-gray-500">
                                                    You are requesting for {daysDifference} days of leave
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="mb-3">
                                        <textarea
                                            rows={3}
                                            placeholder="Reason for Leave"
                                            className="block w-full rounded-md border px-4 py-3.5 text-sm bg-[#FBFBFF] dark:bg-secondary focus:outline-none"
                                            value={reason}
                                            onChange={e => setReason(e.target.value)}
                                        />
                                    </div>
                                </div>
                                {/* Action Buttons */}
                                <div className="px-4 py-2 border-t border-primary/50 flex items-center justify-end gap-2">
                                    <Button
                                    size={'sm'}
                                        variant="outline"
                                        type="button"
                                        onClick={handleClose}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" size={'sm'}>
                                        {loading ? <Loader2 className="animate-spin" /> : "Apply Leave"}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default ApplyLeaveModal;
