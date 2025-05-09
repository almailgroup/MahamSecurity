"use client";

import React, { useEffect, useState } from 'react';
import { InputIcon } from './input-icon';
import { Google2faDataprops } from '../common/google-authenticator/GoogleAuthentication';
import IcnCopy from '../icons/IcnCopy';

interface CopyInputProps {
    google2faData: Google2faDataprops;
    t: (key: string) => string;
}

const CopyInput: React.FC<CopyInputProps> = ({ google2faData, t }) => {
    const [copy, setCopy] = useState(false);

    const handleCopy = async () => {
        if (!google2faData?.secret) return;

        try {
            await navigator.clipboard.writeText(google2faData.secret);
            setCopy(true);
            setTimeout(() => setCopy(false), 1000);
        } catch (error) {
            console.error("Failed to copy:", error);
        }
    };

    return (
        <div className="text-start w-full">
            <div className="relative">
                {copy && (
                    <div className="bg-theme-800 rounded-[6px] text-dark-900 px-1 absolute -top-6 right-2.5 md:text-sm text-[12px]">
                        {t("authenticator.copied")}
                    </div>
                )}
                <InputIcon
                    readOnly
                    value={google2faData?.secret || ""}
                    className="rounded-full pe-2"
                    suffixIcon={
                        <button
                            onClick={handleCopy}
                            className="h-8 w-8 bg-primary p-1.5 rounded-full text-white flex items-center justify-center"
                        >
                            <IcnCopy />
                        </button>
                    }
                />
            </div>
        </div>
    );
};

export default CopyInput;
