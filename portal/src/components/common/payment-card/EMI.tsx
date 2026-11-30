import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import H5 from "@/components/ui/h5";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImagePath } from "@/Constant";
import Image from "next/image";

type Props = {};

const EMI = ({ }: Props) => {
    return (
        <Card className="">
            <CardHeader className="pb-0 xl:pb-0">
                <H5>EMI</H5>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input type="text" placeholder="First Name" className="" />
                    <Input type="text" placeholder="Last Name" className="" />
                    <Input type="text" placeholder="Pincode" className="" />
                    <Select>
                        <SelectTrigger className="">
                            <SelectValue placeholder="Bank Name" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="SBI">SBI</SelectItem>
                                <SelectItem value="ICICI">ICICI</SelectItem>
                                <SelectItem value="BOB">BOB</SelectItem>
                                <SelectItem value="KOTAK">KOTAK</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>
                <div className="">
                    <Select>
                        <SelectTrigger className="my-3">
                            <SelectValue placeholder="Select Card" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="2">2</SelectItem>
                                <SelectItem value="3">3</SelectItem>
                                <SelectItem value="4">4</SelectItem>
                                <SelectItem value="5">5</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <Select>
                        <SelectTrigger className="mt-3">
                            <SelectValue placeholder="Select Duration" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="2015-2016">2015-2016</SelectItem>
                                <SelectItem value="2016-2017">2016-2017</SelectItem>
                                <SelectItem value="2017-2021">2017-2021</SelectItem>
                                <SelectItem value="2021-2024">2021-2024</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <div className="flex gap-4 items-center mt-5">
                        <Image alt="" src={`${ImagePath}/card/mastercardlogo.png`} height={20} width={34} />
                        <Image alt="" src={`${ImagePath}/card/visalogo.png`} height={20} width={62} />
                        <Image alt="" src={`${ImagePath}/card/paypallogo.png`} height={20} width={78} />
                    </div>
                </div>
            </CardContent>
            <CardFooter className="justify-end pt-0 xl:pt-0">
                <Button className="" size={"sm"}>
                    Submit
                </Button>
            </CardFooter>
        </Card>
    );
};

export default EMI;
