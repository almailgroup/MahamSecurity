import React from 'react';
import Image from 'next/image';
import CopyInput from '@/components/ui/CopyInput';
import { Google2faDataprops } from './GoogleAuthentication';
import { ImagePath } from '@/Constant';
interface StepThirdrops {
    google2faData: Google2faDataprops;
  }

const StepThird = ({google2faData}:StepThirdrops) => {
    return (
        <div className="flex flex-col items-center gap-4 max-w-[420px] mx-auto text-center px-4">
            <p className='md:text-base text-sm font-400 text-muted'>Please save this key on paper. This Key will allow you to recover your Google Authenticator in case of phone loss.</p>
            <Image src={`${ImagePath}/backup_key.webp`} alt='' height={150} width={150} />
            <p className='md:text-base text-sm font-400 text-muted pb-5'>Resetting your Google Authentication requires opening a support ticket and takes at least 7 days to process.</p>
            <CopyInput google2faData={google2faData}/>
        </div>
    );
}

export default StepThird;
