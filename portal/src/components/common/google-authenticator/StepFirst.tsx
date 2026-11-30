import React from "react";
import Image from "next/image";
import { ImagePath } from "@/Constant";
interface StepFirstProps {
    t: (key: string) => string;
}

const StepFirst = ({ t }: StepFirstProps) => {
    return (
        <div className="flex flex-col items-center md:gap-4 gap-3">
            <Image src={`${ImagePath}/google-authenticator-logo.webp`} alt="" height={120} width={120} />
            <p className="md:text-base text-sm font-400 text-muted text-center">
                {t("authenticator.install_instruction")}
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-3">
                <a
                    href="https://play.google.com/store/search?q=google+authentication+code+app&c=apps&hl=en-IN"
                    target="_blank"
                >
                    <Image src={`${ImagePath}/google-play.webp`} alt="" height={60} width={180} />
                </a>
                <a href="https://apps.apple.com/us/app/google-authenticator/id388497605" target="_blank">
                    <Image src={`${ImagePath}/appstore.webp`} alt="" height={600} width={180} />
                </a>
            </div>
        </div>
    );
};

export default StepFirst;
