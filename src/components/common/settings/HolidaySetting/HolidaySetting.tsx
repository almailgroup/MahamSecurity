import { UserType } from "@/actions/clientCommon";
import { companyHolidaySettings, getCompanyHolidaySettings, HolidaySettingsPayload } from "@/actions/profileAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import HolidayModal from "@/models/HolidayModal";
import { CalendarIcon, ChevronLeft, ChevronRight, Loader, Trash2, X } from "lucide-react";
import moment from "moment-timezone";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import Loading2 from "../../loader2";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import H4 from "@/components/ui/h4";
import H2 from "@/components/ui/h2";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";

interface SelectedDate {
    date: string;
    title: string;
    day: number;
    month: number;
    year: number;
    _id?: string;
}

const HolidaySetting = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [currentMonth, setCurrentMonth] = useState(5);
    const [currentYear, setCurrentYear] = useState(2025);
    const [selectedDates, setSelectedDates] = useState<SelectedDate[]>([]);
    const [selecteRemoveDate, setSelecteRemoveDate] = useState<Array<any>>([]);
    const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [initialSelectedDates, setInitialSelectedDates] = useState<SelectedDate[]>([]);
    const [companyTimezone, setCompanyTimezone] = useState<string>("UTC");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const updatePermission =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("holiday_setting_update"));
    const months: string[] = moment.months();
    const days: string[] = moment.weekdaysShort();
    const getDaysInMonth = (month: number, year: number) => {
        return new Date(year, month, 0).getDate();
    };

    const getFirstDayOfMonth = (month: number, year: number) => {
        return new Date(year, month - 1, 1).getDay();
    };

    const handleDateClick = (day: number) => {
        const dateKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const today = moment.tz(companyTimezone).format("YYYY-MM-DD");
        const dayKeyFormate = dateKey;
        const existingDate = selectedDates.find((d) => d.date === dateKey);
        if (existingDate) {
            handleDeleteHoliday(existingDate, existingDate?._id);
        } else {
            if (dayKeyFormate <= today) {
                toast.error(t("holiday.past_day_error"));
            } else {
                setSelectedDay(day);
                setIsHolidayModalOpen(true);
            }
        }
    };

    const handleDeleteHoliday = async (existingDate: SelectedDate, existingId: any) => {
        const confirmed = await Swal.fire({
            title: t("holiday.confirm_remove_title"),
            text: t("holiday.confirm_remove_message"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("button.confirm"),
            cancelButtonText: t("button.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    return true;
                } catch (error: any) {
                    Swal.showValidationMessage(`Request failed: ${error.message}`);
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        // Only update state if user confirmed
        if (confirmed.isConfirmed) {
            if (existingId) {
                setSelecteRemoveDate((prev) => [...prev, existingId]);
            }
            const updatedDates = selectedDates.filter((d) => d.date !== existingDate.date);
            setSelectedDates(updatedDates);
        }
    };

    const handleSubmitLeave = (title: string) => {
        if (selectedDay && title.trim()) {
            const dateKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;
            const newDate: SelectedDate = {
                date: dateKey,
                title: title.trim(),
                day: selectedDay,
                month: currentMonth,
                year: currentYear,
            };
            const updatedDates = [...selectedDates, newDate];
            setSelectedDates(updatedDates);
            setIsHolidayModalOpen(false);
            setSelectedDay(null);
        }
    };

    const removeSelectedDate = (dateToRemove: string) => {
        const existingDate = selectedDates.find((d) => d.date === dateToRemove);
        if (existingDate?._id) {
            setSelecteRemoveDate((prev) => [...prev, existingDate._id]);
        }
        const updatedDates = selectedDates.filter((d) => d.date !== dateToRemove);
        setSelectedDates(updatedDates);
    };

    const isDateSelected = (day: number) => {
        const dateKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        return selectedDates.some((d) => d.date === dateKey);
    };

    const getDateTitle = (day: number) => {
        const dateKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const selectedDate = selectedDates.find((d) => d.date === dateKey);
        return selectedDate?.title || "";
    };

    const navigateMonth = (direction: "prev" | "next") => {
        if (direction === "prev") {
            if (currentMonth === 1) {
                setCurrentMonth(12);
                setCurrentYear((prev) => prev - 1);
            } else {
                setCurrentMonth((prev) => prev - 1);
            }
        } else {
            if (currentMonth === 12) {
                setCurrentMonth(1);
                setCurrentYear((prev) => prev + 1);
            } else {
                setCurrentMonth((prev) => prev + 1);
            }
        }
    };

    const formatSelectedDate = (selectedDate: SelectedDate) => {
        return moment.tz(selectedDate.date, "YYYY-MM-DD", companyTimezone).format("ddd, D MMM YYYY");
    };

    const isToday = (day: number) => {
        const today = moment.tz(companyTimezone);
        return (
            today.date() === day &&
            today.month() + 1 === currentMonth &&
            today.year() === currentYear
        );
    };

    const formatNumber = (num: number, lng: string) => {
        return new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US", { useGrouping: false }).format(num);
    };

    const renderCalendar = () => {
        const daysInMonth = getDaysInMonth(currentMonth, currentYear);
        const firstDay = getFirstDayOfMonth(currentMonth, currentYear);
        const days = [];

        // Previous month's trailing days
        for (let i = 0; i < firstDay; i++) {
            const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
            const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
            const prevMonthDays = getDaysInMonth(prevMonth, prevYear);
            const day = prevMonthDays - firstDay + i + 1;

            days.push(
                <div key={`prev-${day}`} className="aspect-square flex items-center justify-center text-gray-300 text-sm">
                    {formatNumber(day, lng)}
                </div>
            );
        }

        // Current month's days
        for (let day = 1; day <= daysInMonth; day++) {
            const selected = isDateSelected(day);
            const title = getDateTitle(day);
            const todayClass = isToday(day);

            days.push(
                <button
                    key={day}
                    onClick={() => handleDateClick(day)}
                    disabled={!updatePermission}
                    className={`aspect-square p-1 rounded-lg transition-all duration-200 relative group border-2 ${selected
                            ? "bg-primary text-white border-gray-200 shadow-custom-shadow"
                            : todayClass
                                ? "bg-teal-500 text-white border-teal-500 shadow-md"
                                : "bg-white dark:bg-sidebar text-gray-700 dark:text-gray-400 border-gray-200 dark:border-gray-400 hover:border-primary/30 hover:bg-primary/50 dark:hover:text-white"
                        }`}
                >
                    <div className="flex flex-col items-center justify-center h-full">
                        <span className={`font-semibold ${title ? "text-xs" : "text-sm"}`}>{formatNumber(day, lng)}</span>
                        {title && <span className="text-xs opacity-90 truncate max-w-full px-1 leading-tight">{title}</span>}
                    </div>
                    {!selected && !todayClass && (
                        <div className="absolute inset-0 bg-orange-500 opacity-0 group-hover:opacity-10 rounded-lg transition-opacity duration-200"></div>
                    )}
                </button>
            );
        }

        // Next month's leading days
        const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
        const remainingCells = totalCells - (firstDay + daysInMonth);
        for (let day = 1; day <= remainingCells; day++) {
            days.push(
                <div key={`next-${day}`} className="aspect-square flex items-center justify-center text-gray-300 text-sm">
                    {formatNumber(day, lng)}
                </div>
            );
        }

        return days;
    };

    const getFormattedResponse = () => {
        return selectedDates.map((date) => ({
            title: date.title,
            date: `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`,
        }));
    };

    const handleSaveChanges = async () => {
        const response = getFormattedResponse();
        await companyHolidaySettingsApi({ holidays: response, removeHolidays: selecteRemoveDate });
    };

    const handleCloseHoliday = () => {
        setIsHolidayModalOpen(false);
        setSelectedDay(null);
    };

    const handleMonthChange = (month: string) => {
        setCurrentMonth(Number.parseInt(month));
    };

    const handleYearChange = (year: string) => {
        setCurrentYear(Number.parseInt(year));
    };

    const generateYearOptions = (lng: string) => {
        const currentYear = new Date().getFullYear();
        const startYear = currentYear - 5;
        const endYear = currentYear + 10;

        const formatter = new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US", {
            useGrouping: false,
        });

        const years = [];
        for (let year = startYear; year <= endYear; year++) {
            years.push({ value: year, label: formatter.format(year) });
        }

        // reverse if you want descending order (latest first)
        return years;
    };

    // Helper function to check if there are any changes
    const hasChanges = () => {
        // Check if there are any removed dates
        if (selecteRemoveDate.length > 0) {
            return true;
        }

        // Check if current selected dates differ from initial dates
        if (selectedDates.length !== initialSelectedDates.length) {
            return true;
        }

        // Check if any date content has changed
        return selectedDates.some((date) => {
            const initialDate = initialSelectedDates.find((initial) => initial.date === date.date);
            return !initialDate || initialDate.title !== date.title;
        });
    };

    const { mutateAsync: companyHolidaySettingsApi, isLoading: btnLoading } = useMutation(
        async (data: HolidaySettingsPayload) => {
            const response = await companyHolidaySettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response?.error);
                } else {
                    // Reset remove list
                    setSelecteRemoveDate([]);

                    // Refetch data to get updated IDs for newly added holidays
                    refetch();

                    toast.success(response.message);
                }
            },
            onError: (error: any) => {
                console.error("Save error:", error);
            },
            onSettled: () => { },
        }
    );

    const {
        isFetching,
        refetch,
    } = useQuery(
        ["getCompanyHolidaySettingsApi"],
        async () => {
            const response = await getCompanyHolidaySettings();
            if (response?.status == 2) {
                handleApiError(response);
            }

            const timezone = response?.meta?.attendanceTimezone || "UTC";
            setCompanyTimezone(timezone);

            if (response?.data?.length != 0) {
                const transformedObject = response?.data.map((item: any) => {
                    const localDate = moment.utc(item.date).tz(timezone);
                    const year = localDate.year();
                    const month = localDate.month() + 1;
                    const day = localDate.date();

                    return {
                        date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
                        title: item.title,
                        day: day,
                        month: month,
                        year: year,
                        _id: item?._id,
                    };
                });
                if (transformedObject && transformedObject?.length != 0) {
                    setSelectedDates(transformedObject);
                    setInitialSelectedDates(transformedObject);
                }
            } else {
                // If no data, reset states
                setSelectedDates([]);
                setInitialSelectedDates([]);
            }
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        setCurrentMonth(currentMonth);
        setCurrentYear(currentYear);
    }, []);

    useEffect(() => {
        if (companyTimezone) {
            const now = moment.tz(companyTimezone);
            setCurrentMonth(now.month() + 1);
            setCurrentYear(now.year());
        }
    }, [companyTimezone]);

    return (
        <>
            <Card>
                {isFetching ? (
                    <Loading2 />
                ) : (
                    <CardContent>
                        <div className="">
                            <div className="max-w-6xl mx-auto">
                                <div className="text-center mb-4">
                                    <H2 className="">{t("holiday.holidays_calendar")}</H2>
                                    <p className="text-gray-600 text-lg">{t("holiday.manage_holidays")}</p>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                                    <div className="lg:col-span-3">
                                        <div className="bg-white dark:bg-opacity-10 rounded-2xl shadow-sm border border-gray-200 overflow-hidden max-w-lg">
                                            <div className="bg-gray-900 dark:bg-primary/30 text-white p-4">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex gap-6">
                                                        <div>
                                                            <H4 className="text-white">
                                                                {months[currentMonth - 1]} {currentYear}
                                                            </H4>
                                                            <p className="text-gray-300 mt-1">{t("holiday.marks_holidays")}</p>
                                                        </div>
                                                        <div className="flex flex-col items-end gap-2">
                                                            <div className="flex items-center gap-2">
                                                                <div className="relative">
                                                                    <Select
                                                                        value={currentMonth.toString()}
                                                                        onValueChange={handleMonthChange}
                                                                    >
                                                                        <SelectTrigger className="w-32 h-10 bg-white/10 backdrop-blur-sm border-white/20 text-white text-sm hover:bg-white/20 transition-all duration-200 rounded-xl shadow-lg">
                                                                            <div className="flex items-center gap-2 rtl:flex-row-reverse">
                                                                                <CalendarIcon className="h-4 w-4 text-orange-400" />
                                                                                <SelectValue />
                                                                            </div>
                                                                        </SelectTrigger>
                                                                        <SelectContent className="backdrop-blur-md rounded-xl shadow-xl">
                                                                            {months.map((month, index) => (
                                                                                <SelectItem
                                                                                    key={month}
                                                                                    value={(index + 1).toString()}
                                                                                    className="rounded-lg mx-1 my-0.5"
                                                                                >
                                                                                    <div className="flex items-center space-x-2">
                                                                                        <span className="font-medium">{month}</span>
                                                                                    </div>
                                                                                </SelectItem>
                                                                            ))}
                                                                        </SelectContent>
                                                                    </Select>
                                                                </div>
                                                                <div className="relative">
                                                                    <Select
                                                                        value={currentYear.toString()}
                                                                        onValueChange={handleYearChange}
                                                                    >
                                                                        <SelectTrigger className="w-24 h-10 bg-white/10 backdrop-blur-sm border-white/20 text-white text-sm hover:bg-white/20 transition-all duration-200 rounded-xl shadow-lg">
                                                                            <div className="flex items-center justify-center">
                                                                                <SelectValue />
                                                                            </div>
                                                                        </SelectTrigger>
                                                                        <SelectContent className="backdrop-blur-md rounded-xl shadow-xl">
                                                                            {generateYearOptions(lng).map((year) => (
                                                                                <SelectItem
                                                                                    key={year.value}
                                                                                    value={year.value.toString()}
                                                                                    className="rounded-lg mx-1 my-0.5"
                                                                                >
                                                                                    <span className="font-medium">{year.label}</span>
                                                                                </SelectItem>
                                                                            ))}
                                                                        </SelectContent>
                                                                    </Select>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => navigateMonth("prev")}
                                                                    className="size-8 p-0 text-white hover:bg-gray-800 rounded-lg"
                                                                >
                                                                    <ChevronLeft className="h-5 w-5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => navigateMonth("next")}
                                                                    className="size-8 p-0 text-white hover:bg-gray-800 rounded-lg"
                                                                >
                                                                    <ChevronRight className="h-5 w-5" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="p-4">
                                                <div className="grid grid-cols-7 gap-2">
                                                    {days.map((day) => (
                                                        <div
                                                            key={day}
                                                            className="text-center py-3 text-sm font-semibold text-gray-500 dark:text-gray-300 uppercase tracking-wide"
                                                        >
                                                            {day}
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="grid grid-cols-7 gap-2">{renderCalendar()}</div>
                                                <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-gray-200">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-4 h-4 bg-teal-500 rounded"></div>
                                                        <span className="text-sm text-gray-600 dark:text-gray-300">
                                                            {t("holiday.holiday_today")}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-4 h-4 bg-primary rounded"></div>
                                                        <span className="text-sm text-gray-600 dark:text-gray-300">
                                                            {t("holiday.holiday_unavailable")}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-4 h-4 bg-white border-2 border-gray-300 rounded"></div>
                                                        <span className="text-sm text-gray-600 dark:text-gray-300">
                                                            {t("holiday.holiday_available")}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="lg:col-span-2 space-y-6">
                                        <div className="bg-white dark:bg-white/5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-500">
                                            <div className="p-4 border-b border-gray-200">
                                                <div className="flex items-center justify-between">
                                                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white/80">
                                                        {t("holiday.selected_dates")}
                                                    </h3>
                                                    <span className="bg-orange-100 text-orange-800 text-xs font-medium px-2.5 py-1 rounded-full">
                                                        {selectedDates.length}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="p-4">
                                                {selectedDates.length === 0 ? (
                                                    <div className="text-center py-8">
                                                        <CalendarIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                                        <p className="text-gray-500 text-sm">{t("holiday.no_dates_selected")}</p>
                                                        <p className="text-gray-400 text-xs mt-1">{t("holiday.click_calendar")}</p>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-3 max-h-[420px] overflow-y-auto">
                                                        {selectedDates.map((selectedDate) => (
                                                            <div
                                                                key={selectedDate.date}
                                                                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                                                            >
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="font-medium text-gray-900 text-sm">
                                                                        {formatSelectedDate(selectedDate)}
                                                                    </div>
                                                                    <div className="text-gray-600 text-xs mt-1 truncate">
                                                                        {selectedDate.title}
                                                                    </div>
                                                                </div>
                                                                {updatePermission && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => removeSelectedDate(selectedDate.date)}
                                                                        className="h-8 w-8 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg ml-2"
                                                                    >
                                                                        <Trash2 className="h-4 w-4" />
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {updatePermission && (
                                            <Button
                                                disabled={btnLoading || !hasChanges()}
                                                className="w-full text-white py-3 rounded-lg font-semibold shadow-sm"
                                                onClick={handleSaveChanges}
                                            >
                                                {btnLoading ? <Loader /> : t("button.save_changes")}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                )}
            </Card>
            <HolidayModal
                open={isHolidayModalOpen}
                close={handleCloseHoliday}
                selectedDay={selectedDay}
                currentMonth={currentMonth}
                currentYear={currentYear}
                handleSubmitLeave={handleSubmitLeave}
            />
        </>
    );
};

export default HolidaySetting;
