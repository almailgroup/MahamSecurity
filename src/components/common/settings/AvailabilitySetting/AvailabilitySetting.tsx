"use client";

import { useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, CheckCircle2, XCircle, Loader } from "lucide-react";
import { useMutation, useQuery } from "react-query";
import {
    AvailabilitySettingsPayload,
    companyAvailabilitySettings,
    getAvailabilitySetting,
} from "@/actions/profileAction";
import { handleApiError } from "@/lib/validation";
import Loading2 from "../../loader2";
import { toast } from "react-toastify";
import H2 from "@/components/ui/h2";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import moment from "moment";

const AvailabilitySetting = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [availability, setAvailability] = useState<number[]>([]);
    const updatePermission =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("availability_setting_update"));
    const days = moment.weekdaysShort();

    const DAY_COLORS = [
        "from-red-400 to-pink-500", // Sunday
        "from-blue-400 to-cyan-500", // Monday
        "from-green-400 to-emerald-500", // Tuesday
        "from-yellow-400 to-orange-500", // Wednesday
        "from-purple-400 to-violet-500", // Thursday
        "from-indigo-400 to-blue-500", // Friday
        "from-pink-400 to-rose-500", // Saturday
    ];

    const handleDayToggle = (dayId: number, enabled: boolean) => {
        setAvailability((prev) => {
            if (enabled) {
                return prev.includes(dayId) ? prev : [...prev, dayId];
            } else {
                return prev.filter((id) => id !== dayId);
            }
        });
    };

    const handleSave = async () => {
        await companyAvailabilitySettingsApi({ days: availability });
    };
    const availableDays = availability.length;

    const { mutateAsync: companyAvailabilitySettingsApi, isLoading: btnLoading } = useMutation(
        async (data: AvailabilitySettingsPayload) => {
            const response = await companyAvailabilitySettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response?.error);
                } else {
                    toast.success(response.message);
                }
            },
            onError: (error: any) => { },
            onSettled: () => { },
        }
    );

    const { data: availabilitySettingData, isFetching } = useQuery(
        useMemo(() => ["getAvailabilitySettingApi"], []),
        async () => {
            const response = await getAvailabilitySetting();
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.data?.days && response?.data?.days != 0) {
                setAvailability(response?.data?.days);
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    return (
        <>
            <Card>
                {isFetching ? (
                    <Loading2 />
                ) : (
                    <CardContent>
                        <div className="max-w-lg mx-auto">
                            <div className="mb-4 text-center">
                                <H2 className="">{t("availability.weekly_schedule")}</H2>
                            </div>

                            <Card className="overflow-hidden shadow-xl border-solid bg-white/80 dark:bg-white/20">
                                <CardHeader className="bg-gradient-to-r from-primary/80  via-primary/50 to-primary/80 dark:from-secondary/80 text-white relative overflow-hidden p-2 xl:p-4">
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"></div>
                                    <div className="relative flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-white/20 rounded-lg">
                                                <Calendar className="w-6 h-6" />
                                            </div>
                                            <div>
                                                <CardTitle className="">{t("availability.availability")}</CardTitle>
                                                <p className="text-purple-100 text-sm">{t("availability.mange_weekly_schedule")}</p>
                                            </div>
                                        </div>
                                        <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                                            {availableDays}/7 {t("availability.days")}
                                        </Badge>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-2 xl:p-4 dark:bg-border">
                                    <div className="divide-y divide-white">
                                        {days.map((day, index) => (
                                            <div
                                                key={index}
                                                className={`group rounded-lg my-1 relative overflow-hidden transition-all duration-300 hover:bg-gradient-to-r hover:from-secondary/5 dark:from-sidebar hover:to-secondary/15 dark:to-sidebar/20 ${availability.includes(index)
                                                        ? "bg-gradient-to-r from-primary/30 to-primary/10"
                                                        : ""
                                                    }`}
                                                style={{
                                                    animationDelay: `${index * 100}ms`,
                                                }}
                                            >
                                                <div className="flex items-center justify-between p-2">
                                                    <div className="flex items-center gap-4">
                                                        <div
                                                            className={`w-12 h-12 rounded-xl bg-gradient-to-br ${DAY_COLORS[index]} flex items-center justify-center text-white font-bold text-sm shadow-lg transform transition-transform group-hover:scale-110`}
                                                        >
                                                            {day}
                                                        </div>
                                                        <div>
                                                            <h3 className="font-semibold text-gray-900 dark:text-white text-lg">
                                                                {day}
                                                            </h3>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <Clock className="w-4 h-4 text-gray-400" />
                                                                <span className="text-sm text-gray-500 dark:text-gray-300">
                                                                    {availability.includes(index)
                                                                        ? t("availability.available")
                                                                        : t("availability.not_available")}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-4">
                                                        <div
                                                            className={`transition-all duration-300 ${availability.includes(index)
                                                                    ? "scale-100 opacity-100"
                                                                    : "scale-75 opacity-50"
                                                                }`}
                                                        >
                                                            {availability.includes(index) ? (
                                                                <CheckCircle2 className="w-5 h-5 text-primary" />
                                                            ) : (
                                                                <XCircle className="w-6 h-6 text-gray-400" />
                                                            )}
                                                        </div>
                                                        <Switch
                                                            disabled={!updatePermission}
                                                            checked={availability.includes(index)}
                                                            onCheckedChange={(checked) => handleDayToggle(index, checked)}
                                                            className=""
                                                        />
                                                    </div>
                                                </div>

                                                {/* {availability.includes(day.id) && (
                                                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-green-400 to-emerald-500"></div>
                                                )} */}
                                            </div>
                                        ))}
                                    </div>

                                    <div className="p-4 bg-primary-foreground/15 rounded-lg">
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="text-sm text-gray-600 dark:text-gray-300">
                                                <span className="font-medium">
                                                    {availableDays} {t("availability.days_selected")}
                                                </span>
                                                <span className="mx-2">•</span>
                                                <span>
                                                    {7 - availableDays} {t("availability.days_off")}
                                                </span>
                                            </div>
                                            <div className="flex gap-1">
                                                {days.map((day, index) => (
                                                    <div
                                                        key={index}
                                                        className={`w-2 h-2 rounded-full transition-all duration-300 ${availability.includes(index)
                                                                ? "bg-primary scale-125"
                                                                : "bg-primary-foreground/50"
                                                            }`}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                        {updatePermission && (
                                            <Button
                                                onClick={handleSave}
                                                className="w-full text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200"
                                                disabled={btnLoading}
                                            >
                                                {btnLoading ? <Loader /> : t("button.save_availability")}
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </CardContent>
                )}
            </Card>
        </>
    );
};

export default AvailabilitySetting;
