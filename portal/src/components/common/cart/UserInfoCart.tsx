import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import H6 from "@/components/ui/h6";
import { ImagePath } from "@/Constant";
import Image from "next/image";

type UserInfoCartProps = {};

const UserInfoCart = ({ }: UserInfoCartProps) => {
    return (
        <>
            <Card>
                <CardHeader className="py-2 xl:py-4">Website Design</CardHeader>
                <CardContent className="py-2 xl:py-0">
                    <div className="flex gap-3 items-center">
                        <div className="h-10 w-10 rounded-full">
                            <Image
                                src={`${ImagePath}/avatar/Avatar2.jpg`}
                                alt=""
                                width={40}
                                height={40}
                                className="h-full w-full rounded-full"
                            />
                        </div>
                        <div className="">
                            <H6 className={""}>Square Dashboard</H6>
                            <p className="text-sm">karson123@gmail.com</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                        <Button size={"sm"} variant={"lightPrimary"} className="px-5">
                            UX Design
                        </Button>
                        <Button size={"sm"} variant={"lightSuccess"} className="px-5">
                            3D Design
                        </Button>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                        <div className="flex items-center gap-1">
                            <Badge variant={"ghost"} className="px-3 py-0">
                                12
                            </Badge>
                            <p className="text-sm">Issues</p>
                        </div>
                        <div className="flex items-center gap-1">
                            <Badge variant={"ghost"} className="px-3 py-0">
                                5
                            </Badge>
                            <p className="text-sm">Resolved</p>
                        </div>
                        <div className="flex items-center gap-1">
                            <Badge variant={"ghost"} className="px-3 py-0">
                                7
                            </Badge>
                            <p className="text-sm">Comment</p>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="xl:py-5">
                    <div className="w-full flex flex-col gap-2">
                        <p className="text-sm font-semibold text-black/70 dark:text-white/70">Task Completed: 6/10</p>
                        <div className="relative w-full bg-gray-200 overflow-hidden rounded-full">
                            <div
                                style={{ width: "60%" }}
                                className="h-4 rounded-full shim-green bg-primary after:absolute after:top-0 after:end-0 after:bottom-0 after:start-0"
                            ></div>
                        </div>
                    </div>
                </CardFooter>
            </Card>
        </>
    );
};

export default UserInfoCart;
