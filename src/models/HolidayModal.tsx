"use client";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { InputPassWord } from "@/components/ui/input-password";
import { FC, useEffect, useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Calendar, ChevronRight, Loader, Mail, Plus, X } from "lucide-react";
import { InputIcon } from "@/components/ui/input-icon";
import { addCompanyApi, editCompanyApi, getPackageApi } from "@/actions/authAction";
import PhoneInput from "@/components/ui/phone-input";
import { t } from "i18next";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";

import { companyValidationSchema } from "@/validation/validations";
import DatePickerRange from "@/components/ui/DatePickerRange";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

import { createZodValidator, handleApiError } from "@/lib/validation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MONTHS } from "@/actions/clientCommon";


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
    handleSubmitLeave
}) => {
    const { lng } = useParams();
    const { t } = useTranslation(lng, "validations");
    const [leaveTitle, setLeaveTitle] = useState("")
    const handleClose = () => {
        close()
        setLeaveTitle("")
    }

    const handleAddLeave = () => {
        handleSubmitLeave(leaveTitle)
        setLeaveTitle("");
    }

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Add Holiday</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label className="text-sm font-medium text-gray-700">Selected Date</Label>
                        <div className="mt-1 text-lg font-semibold text-gray-900">
                            {selectedDay && `${MONTHS[currentMonth]} ${selectedDay}, ${currentYear}`}
                        </div>
                    </div>
                    <div>
                        <Label htmlFor="holiday-title" className="text-sm font-medium text-gray-700">
                            Holiday Title
                        </Label>
                        <Input
                            id="leave-title"
                            value={leaveTitle}
                            onChange={(e) => setLeaveTitle(e.target.value)}
                            placeholder="Leave title"
                            className="mt-1 h-11 rounded-lg border-gray-300 focus:border-orange-500 focus:ring-orange-500"
                        />
                    </div>
                    <div className="flex justify-end space-x-2 pt-4">
                        <Button variant="outline" onClick={handleClose}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAddLeave}
                            disabled={!leaveTitle.trim()}
                            className="bg-orange-500 hover:bg-orange-600 px-4 py-2 rounded-lg"
                        >
                            Add Leave
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};


export default HolidayModal;
