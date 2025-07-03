'use client'
import Image from 'next/image'
import { Button } from '../ui/button'
import { Card, CardContent } from '../ui/card'
import Divider from '../ui/divider'
import H3 from '../ui/h3'
import Lottie from "lottie-react";
import { useRouter } from 'next/navigation'
import pageNotFound from '../../../public/assets/lottie/pageNotFound.json';

type Props = {}

function PageNotFound({ }: Props) {
    const router = useRouter();
    return (
        <Card className='h-[unset] bg-transparent border-none'>
            <CardContent>
                <div className='flex flex-col items-center justify-center h-full'>
                    <div className="max-w-[600px] mb-10">
                        <Lottie animationData={pageNotFound} loop={true} />
                    </div>
                    {/* <H3 className={'text-red-600 mb-5'}>Permission Denied</H3> */}
                    {/* <Button className='min-w-48 bg-primary' size={'sm'} onClick={() => router.back()}>GO Back</Button> */}
                </div>
            </CardContent >
        </Card >
    )
}

export default PageNotFound