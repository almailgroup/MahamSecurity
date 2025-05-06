import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import H5 from "@/components/ui/h5"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import Image from "next/image"

type Props = {
}

const COD = ({ }: Props) => {
    return (
        <Card className="">
            <CardHeader className="pb-0 xl:pb-0"><H5>COD</H5></CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input type="text" placeholder="First Name" className="" />
                    <Input type="text" placeholder="Last Name" className="" />
                    <Input type="text" placeholder="Pincode" className="" />
                    <Input type="text" placeholder="Enter mobile number" className="" />
                    <Input type="text" placeholder="State" className="" />
                    <Input type="text" placeholder="City" className="" />
                </div>
                <div className="">
                    <Textarea className="mt-4" placeholder="Address" />
                </div>
            </CardContent>
            <CardFooter className="justify-end pt-0 xl:pt-0">
                <Button className="" size={'sm'}>Submit</Button>
            </CardFooter>
        </Card>
    )
}

export default COD