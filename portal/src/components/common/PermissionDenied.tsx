import Image from "next/image";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { useParams, useRouter } from "next/navigation";

type Props = {};

function PermissionDenied({ }: Props) {
    const router = useRouter();
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    return (
        <Card className="h-[unset] bg-transparent border-none">
            <CardContent>
                <div className="flex flex-col items-center justify-center h-full">
                    <Image
                        src={"/assets/images/permission-denied.gif"}
                        className="max-w-sm"
                        alt=""
                        height={500}
                        width={500}
                    />
                    {/* <H3 className={'text-red-600 mb-5'}>Permission Denied</H3> */}
                    <Button className="min-w-48" size={"sm"} onClick={() => router.push(`/${lng}/${webUser}/dashboard`)}>
                        GO Back
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

export default PermissionDenied;
