"use client";
import { useContext, useEffect, useState } from "react";
import { SocketContext } from "@/context/SocketProvider";
import { ShieldAlert, Clock, X } from "lucide-react";
import moment from "moment";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "@/i18n/client";
import { useParams, useRouter } from "next/navigation";
import { UserType } from "@/actions/clientCommon";
import { Button } from "@/components/ui/button";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import "swiper/css";

const getRoleString = (type: number, t?: (key: string) => string) => {
    switch (type) {
        case UserType.ADMIN: return t?.("roles.admin") || "Admin";
        case UserType.SUB_ADMIN: return t?.("roles.sub_admin") || "Sub Admin";
        case UserType.COMPANY: return t?.("roles.company") || "Company";
        case UserType.COMPANY_ROLE: return t?.("roles.supervisor") || "Supervisor";
        case UserType.GUARD: return t?.("roles.guard") || t?.("guard_module.guard") || "Employee";
        case UserType.SITE_MANAGEMENT:
            return t?.("roles.site_management") || t?.("site.site_management") || "Site Management";
        case UserType.SITE_SUPERVISOR:
            return t?.("roles.site_supervisor") || t?.("site.site_supervisor") || "Site Supervisor";
        default: return "";
    }
};

const formatTime = (date: Date) => {
    return moment(date).format("hh:mm A");
};

export default function DashboardSosAlerts() {
    const params = useParams() as { lng: string, webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng);
    const router = useRouter();
    const { chatClient, connected } = useContext(SocketContext);
    const [activeAlerts, setActiveAlerts] = useState<any[]>([]);

    const [currentIndex, setCurrentIndex] = useState(0);

    // Filter out expired alerts every minute
    useEffect(() => {
        const interval = setInterval(() => {
            setActiveAlerts((prev) => {
                const now = new Date().getTime();
                const tenMins = 10 * 60 * 1000;
                return prev.filter((alert) => {
                    const diff = now - new Date(alert.createdAt).getTime();
                    return diff <= tenMins;
                });
            });
        }, 60000);
        return () => clearInterval(interval);
    }, []);

    // Listen to socket updates
    useEffect(() => {
        if (connected && chatClient) {
            // Request active alerts from the backend as soon as we are ready to listen
            chatClient.emit("getActiveSosAlerts");

            chatClient.on("sosAlert", (payload: any) => {
                const { type, data } = payload;
                if (type === "new") {
                    setActiveAlerts((prev) => {
                        const exists = prev.find((a) => a._id === data._id);
                        if (exists) return prev;
                        // Prepend the new alert
                        return [data, ...prev];
                    });
                } else if (type === "reply") {
                    setActiveAlerts((prev) => {
                        return prev.map((alert) => {
                            if (alert._id === data.sosId) {
                                const alreadyExists = alert.responses?.some(
                                    (r: any) =>
                                        r.userId === data.reply.userId &&
                                        r.message === data.reply.message &&
                                        Math.abs(new Date(r.createdAt).getTime() - new Date(data.reply.createdAt).getTime()) < 5000
                                );
                                if (alreadyExists) return alert;
                                return {
                                    ...alert,
                                    responses: [...(alert.responses || []), data.reply]
                                };
                            }
                            return alert;
                        });
                    });
                }
            });

            return () => {
                chatClient.off("sosAlert");
            };
        }
    }, [connected, chatClient]);

    const handleDismiss = (id: string) => {
        setActiveAlerts((prev) => prev.filter((a) => a._id !== id));
    };

    if (activeAlerts.length === 0) return null;

    return (
        <div className="space-y-4 mb-6">
            <h3 className="text-lg font-semibold text-red-600 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 animate-pulse" />
                Active SOS Alerts
                {activeAlerts.length > 2 && (
                    <span className="text-xs font-normal text-muted-foreground ml-2">
                        (Showing {currentIndex + 1} & {(currentIndex + 1) % activeAlerts.length + 1} of {activeAlerts.length})
                    </span>
                )}
            </h3>
            {activeAlerts.length <= 2 ? (
                <div className="grid md:grid-cols-2 gap-4">
                    {activeAlerts.map((sos: any) => (
                        <Card
                            key={sos._id}
                            className="bg-red-500/10 border-red-500/20 dark:border-red-500/20 p-3 relative shadow-sm transition-all duration-500 ease-in-out cursor-pointer hover:bg-red-500/20"
                            onClick={() => router.push(`/${lng}/${webUser}/sos`)}
                        >
                        <Button 
                            variant="ghost" 
                            size="icon-sm" 
                            className="absolute top-2 right-2 h-6 w-6 text-red-500 hover:text-red-700 hover:bg-red-500/10 z-10"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDismiss(sos._id);
                            }}
                        >
                            <X size={14} />
                        </Button>
                        <CardContent className="p-0">
                            <div className="flex items-start gap-4 w-full pr-6">
                                <Avatar className="w-10 h-10 border border-red-500 shrink-0">
                                    <AvatarImage
                                        src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${sos?.sender?.profileImage}`}
                                        alt={`${sos?.sender?.name}`}
                                    />
                                    <AvatarFallback className="bg-red-500/20 text-red-700 font-semibold">
                                        {sos?.sender?.name?.charAt(0)?.toUpperCase()}
                                        {sos?.sender?.name?.charAt(1)?.toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                    <p className="font-semibold text-lg flex items-center gap-2 text-red-600 truncate">
                                        {sos?.sender?.name} {sos?.sender?.userType ? `(${getRoleString(sos.sender.userType, t)})` : ""}
                                    </p>
                                    <p className="line-clamp-2 text-secondary/90 dark:text-white/90 break-words">
                                        {sos?.message || "Emergency SOS triggered!"}
                                    </p>
                                    {sos?.address?.fullAddress && (
                                        <p className="text-sm font-medium mt-1 break-words">
                                            <span className="font-semibold">Address:</span> {sos.address.fullAddress}
                                        </p>
                                    )}
                                    {sos?.location?.coordinates && sos.location.coordinates.length === 2 && (
                                        <p className="text-xs font-medium text-red-500/80">
                                            Location: [{sos.location.coordinates[0]}, {sos.location.coordinates[1]}]
                                        </p>
                                    )}
                                    <p className="text-sm flex items-center gap-2 mt-1">
                                        <Clock size={16} className="text-secondary/60 dark:text-primary/60" />
                                        {formatTime(sos?.createdAt)}{" "}
                                        <span className="text-secondary/50 dark:text-primary/50">
                                            {moment(sos?.createdAt).fromNow()}
                                        </span>
                                    </p>
                                </div>
                            </div>
                            
                            {/* Responses Section */}
                            {sos?.responses && sos.responses.length > 0 && (
                                <div className="mt-4 border-t border-red-500/20 pt-4">
                                    <div className="space-y-3 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                        {[...sos.responses].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((reply: any, rIdx: number) => (
                                            <div key={rIdx} className="flex items-start gap-3 bg-background/50 dark:bg-background/20 p-2.5 rounded-md">
                                                <Avatar className="w-6 h-6 shrink-0">
                                                    {reply.user?.profileImage && (
                                                        <AvatarImage
                                                            src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${reply.user.profileImage}`}
                                                            alt={`${reply.user.name}`}
                                                        />
                                                    )}
                                                    <AvatarFallback className="text-xs bg-secondary/10">
                                                        {reply.user?.name?.charAt(0)?.toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-baseline justify-between gap-2">
                                                        <p className="text-xs font-semibold truncate">
                                                            {reply.user?.name} {reply.user?.userType ? `(${getRoleString(reply.user.userType, t)})` : ""}
                                                        </p>
                                                        <p className="text-[10px] text-muted-foreground whitespace-nowrap">
                                                            {moment(reply.createdAt).fromNow()}
                                                        </p>
                                                    </div>
                                                    <p className="text-xs mt-0.5 text-secondary/90 dark:text-white/90 break-words">
                                                        {reply.message}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                    ))}
                </div>
            ) : (
                <Swiper
                    modules={[Autoplay]}
                    spaceBetween={16}
                    slidesPerView={1}
                    breakpoints={{
                        768: {
                            slidesPerView: 2,
                        },
                    }}
                    speed={10000}
                    autoplay={{
                        delay: 0,
                        disableOnInteraction: false,
                    }}
                    loop={true}
                    className="w-full"
                    style={{ '--swiper-wrapper-transition-timing-function': 'linear' } as React.CSSProperties}
                >
                    {activeAlerts.map((sos: any) => (
                        <SwiperSlide key={sos._id}>
                            <Card
                                className="bg-red-500/10 border-red-500/20 dark:border-red-500/20 p-3 relative shadow-sm transition-all duration-500 ease-in-out cursor-pointer hover:bg-red-500/20"
                                onClick={() => router.push(`/${lng}/${webUser}/sos`)}
                            >
                                <Button 
                                    variant="ghost" 
                                    size="icon-sm" 
                                    className="absolute top-2 right-2 h-6 w-6 text-red-500 hover:text-red-700 hover:bg-red-500/10 z-10"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDismiss(sos._id);
                                    }}
                                >
                                    <X size={14} />
                                </Button>
                                <CardContent className="p-0">
                                    <div className="flex items-start gap-4 w-full pr-6">
                                        <Avatar className="w-10 h-10 border border-red-500 shrink-0">
                                            <AvatarImage
                                                src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${sos?.sender?.profileImage}`}
                                                alt={`${sos?.sender?.name}`}
                                            />
                                            <AvatarFallback className="bg-red-500/20 text-red-700 font-semibold">
                                                {sos?.sender?.name?.charAt(0)?.toUpperCase()}
                                                {sos?.sender?.name?.charAt(1)?.toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                            <p className="font-semibold text-lg flex items-center gap-2 text-red-600 truncate">
                                                {sos?.sender?.name} {sos?.sender?.userType ? `(${getRoleString(sos.sender.userType, t)})` : ""}
                                            </p>
                                            <p className="line-clamp-2 text-secondary/90 dark:text-white/90 break-words">
                                                {sos?.message || "Emergency SOS triggered!"}
                                            </p>
                                            {sos?.address?.fullAddress && (
                                                <p className="text-sm font-medium mt-1 break-words">
                                                    <span className="font-semibold">Address:</span> {sos.address.fullAddress}
                                                </p>
                                            )}
                                            {sos?.location?.coordinates && sos.location.coordinates.length === 2 && (
                                                <p className="text-xs font-medium text-red-500/80">
                                                    Location: [{sos.location.coordinates[0]}, {sos.location.coordinates[1]}]
                                                </p>
                                            )}
                                            <p className="text-sm flex items-center gap-2 mt-1">
                                                <Clock size={16} className="text-secondary/60 dark:text-primary/60" />
                                                {formatTime(sos?.createdAt)}{" "}
                                                <span className="text-secondary/50 dark:text-primary/50">
                                                    {moment(sos?.createdAt).fromNow()}
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                    
                                    {sos?.responses && sos.responses.length > 0 && (
                                        <div className="mt-4 border-t border-red-500/20 pt-4">
                                            <div className="space-y-3 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                                {[...sos.responses].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((reply: any, rIdx: number) => (
                                                    <div key={rIdx} className="flex items-start gap-3 bg-background/50 dark:bg-background/20 p-2.5 rounded-md">
                                                        <Avatar className="w-6 h-6 shrink-0">
                                                            {reply.user?.profileImage && (
                                                                <AvatarImage
                                                                    src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${reply.user.profileImage}`}
                                                                    alt={`${reply.user.name}`}
                                                                />
                                                            )}
                                                            <AvatarFallback className="text-xs bg-secondary/10">
                                                                {reply.user?.name?.charAt(0)?.toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-baseline justify-between gap-2">
                                                                <p className="text-xs font-semibold truncate">
                                                                    {reply.user?.name} {reply.user?.userType ? `(${getRoleString(reply.user.userType, t)})` : ""}
                                                                </p>
                                                                <p className="text-[10px] text-muted-foreground whitespace-nowrap">
                                                                    {moment(reply.createdAt).fromNow()}
                                                                </p>
                                                            </div>
                                                            <p className="text-xs mt-0.5 text-secondary/90 dark:text-white/90 break-words">
                                                                {reply.message}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </SwiperSlide>
                    ))}
                </Swiper>
            )}
        </div>
    );
}
