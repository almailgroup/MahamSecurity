"use client"

import { useMemo, useState } from "react"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, Clock, CheckCircle2, XCircle, Loader } from "lucide-react"
import { useMutation, useQuery } from "react-query"
import { AvailabilitySettingsPayload, companyAvailabilitySettings, getAvailabilitySetting } from "@/actions/profileAction"
import { handleApiError } from "@/lib/validation"
import Loading2 from "../../loader2"
import { toast } from "react-toastify"

const DAYS = [
    { id: 0, name: "Sunday", short: "Sun", color: "from-red-400 to-pink-500" },
    { id: 1, name: "Monday", short: "Mon", color: "from-blue-400 to-cyan-500" },
    { id: 2, name: "Tuesday", short: "Tue", color: "from-green-400 to-emerald-500" },
    { id: 3, name: "Wednesday", short: "Wed", color: "from-yellow-400 to-orange-500" },
    { id: 4, name: "Thursday", short: "Thu", color: "from-purple-400 to-violet-500" },
    { id: 5, name: "Friday", short: "Fri", color: "from-indigo-400 to-blue-500" },
    { id: 6, name: "Saturday", short: "Sat", color: "from-pink-400 to-rose-500" },
]

const AvailabilitySetting = ({ t }: { t: (key: string) => string }) => {
    const [availability, setAvailability] = useState<number[]>([])
    const handleDayToggle = (dayId: number, enabled: boolean) => {
        setAvailability((prev) => {
            if (enabled) {
                return prev.includes(dayId) ? prev : [...prev, dayId]
            } else {
                return prev.filter((id) => id !== dayId)
            }
        })
    }

    const handleSave = async () => {
        await companyAvailabilitySettingsApi({ days: availability })
    }
    const availableDays = availability.length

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
            onError: (error: any) => {
            },
            onSettled: () => {
            },
        }
    );

    const { data: availabilitySettingData, isFetching } = useQuery(
        useMemo(() => ["getAvailabilitySettingApi"], []),
        async () => {
            const response = await getAvailabilitySetting();
            if (response?.status == 2) {
                handleApiError(response)
            }
            if (response?.data?.days && response?.data?.days != 0) {
                setAvailability(response?.data?.days)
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
                {isFetching ? <Loading2 /> :
                    <CardContent>
                        <div className="max-w-lg mx-auto p-6">
                            <div className="mb-6 text-center">
                                <h1 className="text-2xl font-bold text-gray-900 mb-2">Weekly Schedule</h1>
                            </div>

                            <Card className="overflow-hidden shadow-xl border-0 bg-white/80 backdrop-blur-sm">
                                <CardHeader className="bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 text-white relative overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"></div>
                                    <div className="relative flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-white/20 rounded-lg">
                                                <Calendar className="w-6 h-6" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-xl font-bold">Availability</CardTitle>
                                                <p className="text-purple-100 text-sm">Manage your weekly schedule</p>
                                            </div>
                                        </div>
                                        <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                                            {availableDays}/7 days
                                        </Badge>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-0">
                                    <div className="divide-y divide-gray-100">
                                        {DAYS.map((day, index) => (
                                            <div
                                                key={day.id}
                                                className={`group relative overflow-hidden transition-all duration-300 hover:bg-gradient-to-r hover:from-gray-50 hover:to-purple-50 ${availability.includes(day.id) ? "bg-gradient-to-r from-green-50 to-emerald-50" : ""
                                                    }`}
                                                style={{
                                                    animationDelay: `${index * 100}ms`,
                                                }}
                                            >
                                                <div className="flex items-center justify-between p-6">
                                                    <div className="flex items-center gap-4">
                                                        <div
                                                            className={`w-12 h-12 rounded-xl bg-gradient-to-br ${day.color} flex items-center justify-center text-white font-bold text-sm shadow-lg transform transition-transform group-hover:scale-110`}
                                                        >
                                                            {day.short}
                                                        </div>
                                                        <div>
                                                            <h3 className="font-semibold text-gray-900 text-lg">{day.name}</h3>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <Clock className="w-4 h-4 text-gray-400" />
                                                                <span className="text-sm text-gray-500">
                                                                    {availability.includes(day.id) ? "Available" : "Not available"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-4">
                                                        <div
                                                            className={`transition-all duration-300 ${availability.includes(day.id) ? "scale-100 opacity-100" : "scale-75 opacity-50"}`}
                                                        >
                                                            {availability.includes(day.id) ? (
                                                                <CheckCircle2 className="w-6 h-6 text-green-500" />
                                                            ) : (
                                                                <XCircle className="w-6 h-6 text-gray-400" />
                                                            )}
                                                        </div>
                                                        <Switch
                                                            checked={availability.includes(day.id)}
                                                            onCheckedChange={(checked) => handleDayToggle(day.id, checked)}
                                                            className="data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-green-500 data-[state=checked]:to-emerald-600 scale-110"
                                                        />
                                                    </div>
                                                </div>

                                                {availability.includes(day.id) && (
                                                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-green-400 to-emerald-500"></div>
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    <div className="p-6 bg-gradient-to-r from-gray-50 to-purple-50 border-t">
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="text-sm text-gray-600">
                                                <span className="font-medium">{availableDays} days selected</span>
                                                <span className="mx-2">•</span>
                                                <span>{7 - availableDays} days off</span>
                                            </div>
                                            <div className="flex gap-1">
                                                {DAYS.map((day) => (
                                                    <div
                                                        key={day.id}
                                                        className={`w-2 h-2 rounded-full transition-all duration-300 ${availability.includes(day.id) ? "bg-green-500 scale-125" : "bg-gray-300"
                                                            }`}
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        <Button
                                            onClick={handleSave}
                                            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200"
                                            size="lg"
                                            disabled={btnLoading}
                                        >
                                            {btnLoading ? <Loader /> : "Save Availability"}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </CardContent>
                }
            </Card>
        </>
    )
}

export default AvailabilitySetting
