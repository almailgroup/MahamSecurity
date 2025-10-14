import React from "react";
import Image from "next/image";
import CopyInput from "@/components/ui/CopyInput";
import { Google2faDataprops } from "./GoogleAuthentication";
import { ImagePath } from "@/Constant";
interface StepThirdrops {
    google2faData: Google2faDataprops;
    t: (key: string) => string;
}

const StepThird = ({ google2faData, t }: StepThirdrops) => {
    return (
        <div className="flex flex-col items-center gap-4 max-w-[420px] mx-auto text-center px-4">
            <p className="md:text-base text-sm font-400 text-muted">{t("authenticator.save_key_warning")}</p>
            <Image src={`${ImagePath}/backup_key.webp`} alt="" height={150} width={150} />
            <p className="md:text-base text-sm font-400 text-muted pb-5">{t("authenticator.reset_warning")}</p>
            <CopyInput t={t} google2faData={google2faData} />
        </div>
    );
};

export default StepThird;
