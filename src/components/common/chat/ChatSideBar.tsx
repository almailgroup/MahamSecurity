import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import H6 from "@/components/ui/h6";
import { InputIcon } from "@/components/ui/input-icon";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ImagePath } from "@/Constant";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import Image from "next/image";

type ChatSideBarProps = {
    toggle: any;
    setToggle: any;
};

export default function ChatSideBar({ toggle, setToggle }: ChatSideBarProps) {
    return (
        <Card className="">
            <CardHeader className="p-2 xl:p-4 pb-0 xl:pb-0">
                <CardTitle className="mb-3">Chat</CardTitle>
                <InputIcon
                    placeholder="Search messages or users"
                    className="w-full"
                    prefixIcon={<Search className="text-primary" />}
                />
                <p className="mt-3 text-lg">Recent</p>
            </CardHeader>
            <CardContent className="p-0 xl:p-0 pb-2 xl:pb-3">
                <ScrollArea className="[&>div>div[style]]:!block">
                    <div className=" px-4 rounded-lg p-2 xl:p-4 h-[calc(100vh-294px)] xl:h-[calc(100vh-306px)] xxl:h-[calc(100vh-322px)] max-h-full">
                        <ul>
                            {[...Array(15)].map((items, index) => (
                                <li
                                    className="bg-primary/5 rounded-md p-4 my-2 cursor-pointer"
                                    key={index}
                                    onClick={() => setToggle(!toggle)}
                                >
                                    <div className="flex gap-2 items-center">
                                        <div className="relative">
                                            <Image
                                                src={`${ImagePath}/avatar/Avatar2.jpg`}
                                                className="rounded-full"
                                                alt=""
                                                height={40}
                                                width={40}
                                            />
                                            <span
                                                className={cn(
                                                    "w-2 h-2 rounded-full absolute bottom-0.5 end-0",
                                                    index == 0 || index == 5 || index == 12 ? "bg-green-500" : "bg-red-600"
                                                )}
                                            ></span>
                                        </div>
                                        <div className="w-full">
                                            <div className="flex justify-between items-center">
                                                <H6>Brown Acum</H6>
                                                <p className="text-xs">10:05 PM</p>
                                            </div>
                                            <p className="text-xs">typing ...</p>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
