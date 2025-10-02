"use client";
import { Input } from "@/components/ui/input";
import { Clock, X } from "lucide-react";
import moment from "moment";
import { FC, useState, useRef, useEffect } from "react";

// Custom Time Input Component
const TimeInput: FC<{
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    label?: string;
    t: (key: string) => string
    lng: string
}> = ({ value, onChange, placeholder = "HH:MM", label, t, lng }) => {
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [selectedHour, setSelectedHour] = useState(12);
    const [selectedMinute, setSelectedMinute] = useState(0);
    const [selectedPeriod, setSelectedPeriod] = useState('AM');
    const timePickerRef = useRef<HTMLDivElement>(null);

    // Convert 24-hour time to 12-hour display format
    const convertTo12Hour = (time24: string) => {
        if (!time24) return '';

        const [hours, minutes] = time24.split(':').map(Number);
        let hour12 = hours;
        let period = 'AM';

        if (hours === 0) {
            hour12 = 12;
            period = 'AM';
        } else if (hours === 12) {
            hour12 = 12;
            period = 'PM';
        } else if (hours > 12) {
            hour12 = hours - 12;
            period = 'PM';
        } else {
            period = 'AM';
        }

        return `${hour12.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${period}`;
    };

    // Convert 24-hour time to 12-hour display format
    const formatLocalizedTime = (time24: string) => {
        if (!time24) return "";

        const [hours, minutes] = time24.split(":").map(Number);
        return moment({ hour: hours, minute: minutes })
            .format("hh:mm A");
    };

    // Initialize values from prop
    useEffect(() => {
        if (value) {
            const [hours, minutes] = value.split(':').map(Number);

            if (hours === 0) {
                setSelectedHour(12);
                setSelectedPeriod('AM');
            } else if (hours === 12) {
                setSelectedHour(12);
                setSelectedPeriod('PM');
            } else if (hours > 12) {
                setSelectedHour(hours - 12);
                setSelectedPeriod('PM');
            } else {
                setSelectedHour(hours);
                setSelectedPeriod('AM');
            }
            setSelectedMinute(minutes || 0);
        }
    }, [value]);

    const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let inputValue = e.target.value;

        // Remove any non-digit characters except colon
        inputValue = inputValue.replace(/[^\d:]/g, '');

        // Auto-format as user types
        if (inputValue.length === 2 && !inputValue.includes(':')) {
            inputValue += ':';
        }

        // Limit to HH:MM format
        if (inputValue.length <= 5) {
            onChange(inputValue);
        }
    };

    const handleBlur = () => {
        // Validate and format on blur
        if (value) {
            const timeParts = value.split(':');
            if (timeParts.length === 2) {
                let hours = parseInt(timeParts[0]) || 0;
                let minutes = parseInt(timeParts[1]) || 0;

                // Ensure valid time ranges
                hours = Math.min(23, Math.max(0, hours));
                minutes = Math.min(59, Math.max(0, minutes));

                const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                onChange(formattedTime);
            }
        }
    };

    const handleClockClick = () => {
        setShowTimePicker(!showTimePicker);
    };

    const handleClearTime = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange('');
        setShowTimePicker(false);
        // Reset to default values
        setSelectedHour(12);
        setSelectedMinute(0);
        setSelectedPeriod('AM');
    };

    const handleOK = () => {
        let hour24 = selectedHour;
        if (selectedPeriod === 'AM' && selectedHour === 12) {
            hour24 = 0;
        } else if (selectedPeriod === 'PM' && selectedHour !== 12) {
            hour24 = selectedHour + 12;
        }

        const formattedTime = `${hour24.toString().padStart(2, '0')}:${selectedMinute.toString().padStart(2, '0')}`;
        onChange(formattedTime);
        setShowTimePicker(false);
    };

    const handleCancel = () => {
        setShowTimePicker(false);
    };

    const handleClickOutside = (e: MouseEvent) => {
        if (timePickerRef.current && !timePickerRef.current.contains(e.target as Node)) {
            setShowTimePicker(false);
        }
    };

    // Add event listener for clicking outside
    useEffect(() => {
        if (showTimePicker) {
            document.addEventListener('mousedown', handleClickOutside);
        } else {
            document.removeEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showTimePicker]);

    // Generate arrays for scrollable columns
    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const minutes = Array.from({ length: 60 }, (_, i) => i);
    const periods = ['AM', 'PM'];
    // const periods =
    //     lng === "ar"
    //         ? [moment().locale("ar").format("A"), moment().locale("ar").add(12, "hours").format("A")]
    //         : ["AM", "PM"];

    return (
        <div className="relative">
            <label className="block text-sm font-medium mb-2">
                {label}
            </label>
            <div className="relative">
                <Input
                    type="text"
                    value={convertTo12Hour(value)}
                    // value={formatLocalizedTime(value)}
                    onChange={handleTimeChange}
                    onBlur={handleBlur}
                    placeholder={placeholder}
                    className="pe-20 cursor-pointer"
                    maxLength={5}
                    readOnly
                    onClick={handleClockClick}
                />
                <div className="absolute end-3 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
                    {value && (
                        <X
                            className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-red-500 transition-colors"
                            onClick={handleClearTime}
                        // title="Clear time"
                        />
                    )}
                    <Clock
                        className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                        onClick={handleClockClick}
                    // title="Select time"
                    />
                </div>

                {showTimePicker && (
                    <div
                        ref={timePickerRef}
                        className="absolute top-full left-0 mt-1 z-50 bg-gray-200 dark:bg-gray-800 rounded-lg shadow-custom-shadow overflow-hidden w-full"
                    >
                        {/* Header */}
                        <div className="px-4 py-3 border-b border-gray-700">
                            {/* <h3 className="text-sm font-medium text-gray-300">Basic time picker</h3> */}
                            <div className="text-lg font-mono mt-1">
                                {/* {selectedHour.toString().padStart(2, '0')}:{selectedMinute.toString().padStart(2, '0')} {selectedPeriod} */}
                                {formatLocalizedTime(`${selectedHour}:${selectedMinute}`)}
                            </div>
                        </div>

                        {/* Time Picker Columns */}
                        <div className="flex dark:bg-gray-700 bg-gray-400" style={{ height: '200px' }}>
                            {/* Hours Column */}
                            <div className="flex-1 overflow-y-auto theme-scrollbar">
                                {hours.map((hour) => (
                                    <div
                                        key={hour}
                                        className={`px-3 py-2 text-center cursor-pointer border-b text-sm ${selectedHour === hour
                                            ? 'bg-primary/80 text-white'
                                            : 'hover:bg-gray-500 bg-gray-400 text-gray-100 dark:hover:bg-gray-700 dark:bg-gray-600 dark:text-gray-300'
                                            }`}
                                        onClick={() => setSelectedHour(hour)}
                                    >
                                        {hour.toString().padStart(2, '0')}
                                    </div>
                                ))}
                            </div>

                            {/* Minutes Column */}
                            <div className="flex-1 overflow-y-auto theme-scrollbar border-gray-600">
                                {minutes.map((minute) => (
                                    <div
                                        key={minute}
                                        className={`px-3 py-2 text-center cursor-pointer border-b text-sm ${selectedMinute === minute
                                            ? 'bg-primary/80 text-white'
                                            : 'hover:bg-gray-500 bg-gray-400 text-gray-100 dark:hover:bg-gray-700 dark:bg-gray-600 dark:text-gray-300'
                                            }`}
                                        onClick={() => setSelectedMinute(minute)}
                                    >
                                        {minute.toString().padStart(2, '0')}
                                    </div>
                                ))}
                            </div>

                            {/* AM/PM Column */}
                            <div className="flex-1 overflow-y-auto theme-scrollbar border-gray-600">
                                {periods.map((period) => (
                                    <div
                                        key={period}
                                        className={`px-3 py-2 text-center cursor-pointer border-b text-sm ${selectedPeriod === period
                                            ? 'bg-primary/80 text-white'
                                            : 'hover:bg-gray-500 bg-gray-400 text-gray-100 dark:hover:bg-gray-700 dark:bg-gray-600 dark:text-gray-300'
                                            }`}
                                        onClick={() => setSelectedPeriod(period)}
                                    >
                                        {period}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Footer Buttons */}
                        <div className="flex justify-between p-3 bg-gray-300 dark:bg-gray-800 border-t border-gray-700">
                            <button
                                onClick={handleClearTime}
                                className="px-4 py-1 text-sm text-red-400 hover:text-red-300 transition-colors"
                            >
                                {t("date_time_picker.clear") || "CLEAR"}
                            </button>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleCancel}
                                    className="px-4 py-1 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                                >
                                    {t("date_time_picker.cancel") || "CANCEL"}
                                </button>
                                <button
                                    onClick={handleOK}
                                    className="px-4 py-1 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                                >
                                    {t("date_time_picker.ok") || "OK"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TimeInput;