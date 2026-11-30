import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import H5 from "@/components/ui/h5";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {};

const NetBanking = ({ }: Props) => {
    return (
        <Card className="">
            <CardHeader className="pb-0 xl:pb-0">
                <H5>Net Banking</H5>
            </CardHeader>
            <CardContent>
                <Input type="text" placeholder="AC Holder name" className="mb-3" />
                <Input type="text" placeholder="Account number" className="mb-3" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-3">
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
                    <Input type="text" placeholder="ICFC code" className="" />
                </div>
                <Input type="text" placeholder="Enter mobile name" className="mb-3" />
                <Input type="text" placeholder="Other Details" className="" />
            </CardContent>
            <CardFooter className="justify-end pt-0 xl:pt-0">
                <Button className="" size={"sm"}>
                    Submit
                </Button>
            </CardFooter>
        </Card>
    );
};

export default NetBanking;
