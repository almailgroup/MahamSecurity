import H5 from "@/components/ui/h5"
import H6 from "@/components/ui/h6"
import { cn } from "@/lib/utils"
import Image from "next/image"
import { ReactNode } from "react"

type Props = {
    icon: ReactNode,
    iconBgColor: string,
    priceColor: string,
    heading: string,
    date: any,
    price: string,
    email: string,
}

const TransactionCard = ({ icon, iconBgColor, priceColor, date, heading, price, email }: Props) => {
    return (
        <div className="flex justify-between items-center my-3 pb-3 border-b border-dashed">
            <div className="flex items-center gap-3">
                <div className={cn(('w-11 h-11 flex items-center justify-center rounded-full'), iconBgColor)}>
                    {/* <Image src={icon} alt="" width={40} height={40}/> */}
                    {icon}
                </div>
                <div className="">
                    <H6>{heading}</H6>
                    <p className="text-sm text-muted-foreground">{email}</p>
                    <p className="text-sm text-muted-foreground">{date}</p>
                </div>
            </div>
            <div className="">
                <p className={cn(('text-base font-semibold'), priceColor)}>{price}</p>
            </div>
        </div>
    )
}

export default TransactionCard