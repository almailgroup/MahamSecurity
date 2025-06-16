"use client";
import { Card, CardContent } from "@/components/ui/card"
import { Clock, MessageSquareMore, TimerIcon } from "lucide-react"
import Image from "next/image"



const NotificationList = ({ t }: { t: (key: string) => string }) => {
    return (
        <Card>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
                {
                    [...Array(10)].map((items, index) => (
                        <Card className="bg-primary/10 p-3" key={index}>
                            <CardContent className="p-0 xl:p-0">
                                <div className="flex items-start gap-4">
                                    <div className="h-10 w-10 rounded-full pt-1">
                                        <Image src='/assets/images/avatar/Avatar1.jpg' alt="" height={40} width={40} className="rounded-full object-cover" />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <p className="font-medium text-base">Shane Watson</p>
                                        <p className="flex items-center gap-2 text-secondary/80"><MessageSquareMore size={18} className="text-primary" /> Mentioned you in a comment Well done! Proud of you ❤️</p>
                                        <p className="text-sm flex items-center gap-2"><Clock size={17} className="text-secondary/50" />10:20 AM <span className="text-secondary/50">August 7, 2024</span></p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )
                    )
                }
            </CardContent>
        </Card>
    )
};

export default NotificationList;
