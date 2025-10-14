import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import H5 from "@/components/ui/h5";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {};

const DebitCard = ({ }: Props) => {
    return (
        <Card className="">
            <CardHeader className="pb-0 xl:pb-0">
                <H5>Debit card</H5>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input type="text" placeholder="Full Name here" className="" />
                    <Input type="text" placeholder="Card number" className="" />
                    <Input type="text" placeholder="CVV number" className="" />
                    <Input type="text" placeholder="CVC" className="" />
                </div>
                <div className="">
                    <label htmlFor="" className="my-3 block">
                        Expiration Date
                    </label>
                    <Select>
                        <SelectTrigger className="my-3">
                            <SelectValue placeholder="Select Month" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="Jan">Jan</SelectItem>
                                <SelectItem value="Feb">Feb</SelectItem>
                                <SelectItem value="March">March</SelectItem>
                                <SelectItem value="April">April</SelectItem>
                                <SelectItem value="May">May</SelectItem>
                                <SelectItem value="Jun">Jun</SelectItem>
                                <SelectItem value="July">July</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <Select>
                        <SelectTrigger className="mt-3">
                            <SelectValue placeholder="Select Year" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="2015">2015</SelectItem>
                                <SelectItem value="2016">2016</SelectItem>
                                <SelectItem value="2017">2017</SelectItem>
                                <SelectItem value="2018">2018</SelectItem>
                                <SelectItem value="2019">2019</SelectItem>
                                <SelectItem value="2020">2020</SelectItem>
                                <SelectItem value="2021">2021</SelectItem>
                                <SelectItem value="2022">2022</SelectItem>
                                <SelectItem value="2023">2023</SelectItem>
                                <SelectItem value="2024">2024</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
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

export default DebitCard;
