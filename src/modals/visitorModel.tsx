'use client'
import { visitorDetails } from "@/actions/visitorAction"
import { Card, CardContent } from "@/components/ui/card"
import H5 from "@/components/ui/h5"
import moment from "moment"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import permissionProvider from "@/context/PermissionProvider"
import CommonErrorPage from "@/components/Other/Error/Common/CommonErrorPage"
import Loading from "@/components/common/loader"

type VisitorDetailsProps = {}

const VisitorModel = ({ t, close }: { t: (key: string) => string; close: () => void }) => {
  const { admin, permissions } = permissionProvider();
  const [loading, setLoading] = useState(false);
  const searchParams = useSearchParams();
  const rawId: any = searchParams.get("id");
  const router = useRouter();

  const queryKey = useMemo(() => ["visitorDetail", rawId], [rawId]);

  const { data: visitorData,
    refetch,
    isFetching: isLoading,
  } = useQuery(
    queryKey,
    async () => {
      if (!rawId) return null;
      setLoading(true);
        const response = await visitorDetails(rawId);
        
      setLoading(false);
    //   if (response?.status === 2) {
    //     throw new Error(response?.error || "Failed to fetch visitor details");
    //   }
      return response?.data;
    },
    {
      enabled: !!rawId,
      refetchOnWindowFocus: false,
    }
  );

  const getPurposeText = (purpose: number) => {
    const purposeMap: Record<number, string> = {
      1: "Visitor",
      2: "Meeting", 
      3: "Delivery",
      4: "Interview",
      5: "Maintenance",
      6: "Other",
    }
    return purposeMap[purpose] || "-"
  }

  const getStatusBadge = (checkIn: any, checkOut: any) => {
    if (checkIn && checkOut) {
      return <Badge variant="lightSuccess">Completed</Badge>
    } else if (checkIn && !checkOut) {
      return <Badge variant="lightWarning">In Progress</Badge>
    } else {
      return <Badge variant="lightDanger">Not Started</Badge>
    }
  }

  return (
    isLoading ? (
      <Loading />
    ) : visitorData ? (
      <div className="grid grid-cols-1 gap-4 xl:gap-6">
        <Card className="md:col-span-2 xl:col-span-2">
          <div className="flex justify-end items-center gap-4 p-4 border-b border-border">
            <Button className={'ps-2'} size={'sm'} onClick={() => router.back()}>
              <ArrowLeft className="me-1" /> Back
            </Button>
          </div>
          <CardContent className="">
            <div className="mb-8">
              <div className="mb-2">
                <H5>Visitor Details</H5>
              </div>
              <div className="grid xl:grid-cols-3 sm:grid-cols-2 grid-cols-1 gap-2.5">
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Visitor Name :</p>
                  <p className="">{visitorData?.name || '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Mobile :</p>
                  <p className="">{visitorData?.mobile || '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Vehicle No :</p>
                  <p className="">{visitorData?.vehicleNo || '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Purpose :</p>
                  <p className="">{getPurposeText(visitorData?.purpose)}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Guard Name :</p>
                  <p className="">{visitorData?.guard?.name || '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Site Name :</p>
                  <p className="">{visitorData?.site?.name || '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Check In :</p>
                  <p className="">{visitorData?.checkIn ? moment(visitorData.checkIn).format("DD MMMM YYYY, hh:mm A") : '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Check Out :</p>
                  <p className="">{visitorData?.checkOut ? moment(visitorData.checkOut).format("DD MMMM YYYY, hh:mm A") : '-'}</p>
                </div>
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Status :</p>
                  <p className="">{getStatusBadge(visitorData?.checkIn, visitorData?.checkOut)}</p>
                </div>
                
                {visitorData?.notes && (
                  <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm xl:col-span-3 sm:col-span-2 col-span-1">
                    <p className="text-primary font-medium whitespace-nowrap">Notes :</p>
                    <p className="">{visitorData.notes}</p>
                  </div>
                )}
                
                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                  <p className="text-primary font-medium whitespace-nowrap">Created Date :</p>
                  <p className="">{visitorData?.createdAt ? moment(visitorData.createdAt).format("DD MMMM YYYY, hh:mm A") : '-'}</p>
                </div>
                
                {visitorData?.updatedAt && (
                  <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                    <p className="text-primary font-medium whitespace-nowrap">Last Updated :</p>
                    <p className="">{moment(visitorData.updatedAt).format("DD MMMM YYYY, hh:mm A")}</p>
                  </div>
                )}
              </div>
            </div>
            
            {/* Visit Duration */}
            {visitorData?.checkIn && visitorData?.checkOut && (
              <div className="mb-8">
                <div className="mb-2">
                  <H5>Visit Summary</H5>
                </div>
                <div className="grid xl:grid-cols-3 sm:grid-cols-2 grid-cols-1 gap-2.5">
                  <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                    <p className="text-primary font-medium whitespace-nowrap">Total Duration :</p>
                    <p className="">
                      {(() => {
                        const checkIn = moment(visitorData.checkIn);
                        const checkOut = moment(visitorData.checkOut);
                        const duration = moment.duration(checkOut.diff(checkIn));
                        const hours = Math.floor(duration.asHours());
                        const minutes = duration.minutes();
                        return `${hours}h ${minutes}m`;
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    ) : (
      <CommonErrorPage error="404" message="Visitor details not found" />
    )
  )
}

export default VisitorModel