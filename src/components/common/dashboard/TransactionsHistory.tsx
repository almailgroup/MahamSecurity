import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import TransactionCard from "./TransactionCard"
import { cn } from "@/lib/utils"
import moment from "moment"
import Link from "next/link"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Image from "next/image" // Import Next.js Image component

type transactionsProps = {
  className?: string,
  transactionHistory?: any
}

const TransactionsHistory = ({ className, transactionHistory }: transactionsProps) => {
  const BASE_PATH = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
  
  return (
    <Card className={cn("", className)}>
      <CardHeader>
        <CardTitle>Doctor Approval</CardTitle>
      </CardHeader>
      <CardContent>
        {transactionHistory?.slice(0, 6)?.map((data: any, index: number) => (
          <TransactionCard
            key={index}
            date={moment(data?.createdAt).format("D MMM YYYY - h:mma")}
            email={data?.doctorEmail}
            heading={
              data?.doctorName?.length > 40
                ? `${data?.doctorName.substring(0, 40)}...`
                : data?.doctorName
            }
            icon={
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 relative">
                {data?.profileImage ? (
                  <Image
                    src={`${BASE_PATH}/${data.profileImage}`}
                    alt={data.doctorName}
                    width={80}  // Double the display size for retina displays
                    height={80}
                    quality={100} // Maximum quality
                    priority={index < 3} // Prioritize first few images
                    className="object-cover object-center w-full h-full"
                    onError={(e) => {
                      // Fallback to initials if image fails to load
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-full bg-gray-500 text-white font-medium uppercase">
                    {`${data?.firstName?.charAt(0) || ""}${data?.lastName?.charAt(0) || ""}`}
                  </div>
                )}
              </div>
            }
            iconBgColor=""
            price={""}
            priceColor="text-green-400"
          />
        ))}
        {transactionHistory?.length > 6 && (
          <div className="flex justify-end mt-4">
            <Link href="/doctor/list" className="text-md text-primary hover:underline font-bold">
              View All
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default TransactionsHistory