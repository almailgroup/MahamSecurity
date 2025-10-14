import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import Image from "next/image";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export function PayslipSkeleton({ paySlipData }: { paySlipData: any }) {
    return (
        <Card className="col-span-3 relative">
            <CardContent className="relative z-10">
                <div className="w-full relative p-6 rounded-lg space-y-6">
                    <div className="absolute -rotate-45 top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20">
                        {paySlipData?.company?.companyDetails?.logo && (
                            <Image
                                src={`${BASE_URL}/${paySlipData?.company?.companyDetails?.logo}`}
                                alt="Preview"
                                height={500}
                                width={500}
                                className="h-32"
                                onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                }}
                            />
                        )}
                    </div>
                    <div className="flex justify-between items-start">
                        <div className="w-[60%] space-y-2">
                            <Skeleton className="h-6 w-64" />
                            <Skeleton className="h-5 w-48" />
                            <Skeleton className="h-4 w-56" />
                            <Skeleton className="h-4 w-52" />
                        </div>
                        <Skeleton className="h-12 w-36 rounded-lg" />
                    </div>
                    <Skeleton className="h-6 w-32" />
                    <div className="border-t border-border pt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {Array.from({ length: 10 }).map((_, index) => (
                                <div key={index} className="space-y-2">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-4 w-32" />
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="border-t border-border pt-4">
                        <Skeleton className="h-5 w-32 mb-4" />
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {Array.from({ length: 4 }).map((_, index) => (
                                <div key={index} className="space-y-2">
                                    <Skeleton className="h-4 w-28" />
                                    <Skeleton className="h-5 w-8" />
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="border-t border-border pt-4">
                        <Skeleton className="h-5 w-24 mb-4" />
                        <div className="space-y-3 max-w-md ml-auto">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <div key={index} className="flex justify-between">
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-20" />
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="bg-secondary/50 p-4 rounded-md">
                        <div className="space-y-2 max-w-md ml-auto">
                            <div className="flex justify-between">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                            <div className="flex justify-between">
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-4 w-40" />
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-96" />
                        <Skeleton className="h-3 w-80" />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
