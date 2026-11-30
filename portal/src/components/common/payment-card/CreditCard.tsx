import { Card, CardContent, CardHeader } from "@/components/ui/card";
import H5 from "@/components/ui/h5";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { ImagePath } from "@/Constant";
import Image from "next/image";

type Props = {};

const CreditCard = ({ }: Props) => {
    return (
        <Card className="md:col-span-2">
            <CardHeader className="pb-0 xl:pb-0">
                <H5>Credit card</H5>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-5">
                    <div className="col-span-3 order-2 md:order-1">
                        <Input type="text" placeholder="Card number" className="mb-3" />
                        <Input type="text" placeholder="First Name" className="my-3" />
                        <Input type="date" className="block my-3" />
                        <Input type="text" placeholder="Name on card" className="my-3" />
                        <Select>
                            <SelectTrigger className="">
                                <SelectValue placeholder="Select Type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectLabel>Select Card Type</SelectLabel>
                                    <SelectItem value="master">Master</SelectItem>
                                    <SelectItem value="visa">Visa</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="col-span-2 flex items-start justify-center w-full sm:px-5 order-1 md:order-2 mb-3">
                        <Image src={`${ImagePath}/card/mastercard.png`} alt="" height={120} width={300} />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default CreditCard;
