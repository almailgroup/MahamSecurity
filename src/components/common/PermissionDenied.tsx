import Image from 'next/image'
import { Button } from '../ui/button'
import { Card, CardContent } from '../ui/card'
import Divider from '../ui/divider'
import H3 from '../ui/h3'

type Props = {}

function PermissionDenied({ }: Props) {
    return (
        <Card className='border-solid'>
            <CardContent>
                <div className='flex flex-col items-center justify-center h-full'>
                    <Image src={'/assets/images/permission-denied.gif'} className='max-w-sm' alt='' height={500} width={500} />
                    {/* <H3 className={'text-red-600 mb-5'}>Permission Denied</H3> */}
                    <Button className='min-w-48' size={'sm'} >Home</Button>
                </div>
            </CardContent>
        </Card>
    )
}

export default PermissionDenied