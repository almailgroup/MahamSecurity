"use client";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { toast } from "react-toastify";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MONTHS } from "@/actions/clientCommon";
import moment from "moment";

interface HolidayModalProps {
    open: boolean;
    close: () => void;
    selectedDay: number | null
    currentMonth: number
    currentYear: number
    handleSubmitLeave: (title: string) => void;
}

const HolidayModal: FC<HolidayModalProps> = ({
    open,
    close,
    selectedDay,
    currentMonth,
    currentYear,
    handleSubmitLeave,
}) => {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const [leaveTitle, setLeaveTitle] = useState("")
    const handleClose = () => {
        close()
        setLeaveTitle("")
    }

    const handleAddLeave = () => {
        // Check if leaveTitle contains at least one letter
        if (!/[a-zA-Z]/.test(leaveTitle)) {
            toast.error(t("leave.title_must_contain_at_least_one_letter"));
            return;
        }
        handleSubmitLeave(leaveTitle);
        setLeaveTitle("");
    };

    const handleTitleChange = (e: any) => {
        const value = e.target.value;
        // Remove special characters using regex (allows letters, numbers, spaces)
        const sanitizedValue = value.replace(/[^a-zA-Z0-9 ]/g, "");
        setLeaveTitle(sanitizedValue);
    };

    const formattedDate = selectedDay
        ? moment(`${currentYear}-${currentMonth}-${selectedDay}`, "YYYY-M-D")
            .format("DD MMMM, YYYY")
        : "";

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="rtl:text-right">{t("holiday.add_holiday")}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("holiday.selected_dates")}</Label>
                        <div className="mt-1 text-lg font-semibold text-gray-900 dark:text-white/90">
                            {formattedDate}
                        </div>
                    </div>
                    <div>
                        <Label htmlFor="holiday-title" className="text-sm font-medium text-gray-700 dark:text-white/90 mb-2">
                            {t("holiday.holiday_title")}<span className='text-red-600'>*</span>
                        </Label>
                        <Input
                            id="leave-title"
                            value={leaveTitle}
                            // onChange={(e) => setLeaveTitle(e.target.value)}
                            onChange={handleTitleChange}
                            placeholder={t("holiday.holiday_title")}
                            className="mt-1 h-11 rounded-lg border-gray-300"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={handleClose}>
                            {t("button.cancel")}
                        </Button>
                        <Button
                            onClick={handleAddLeave}
                            disabled={!leaveTitle.trim()}
                            className=""
                        >
                            {t("button.add_leave")}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};


export default HolidayModal;
