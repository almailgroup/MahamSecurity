"use client";
import React, { useEffect, useMemo, useState } from "react";
import StepFirst from "./StepFirst";
import StepSecond from "./StepSecond";
import StepThird from "./StepThird";
import { Button } from "@/components/ui/button";
import H6 from "@/components/ui/h6";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import H5 from "@/components/ui/h5";
import { GoogleAuthenticatorModal } from "./GoogleAuthenticatorModal";
import { useMutation, useQuery } from "react-query";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { generateGoogle2faLogin, getProfile } from "@/actions/authAction";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import Loading2 from "../loader2";
export interface Google2faDataprops {
    secret: string;
    data_url: string;
}

const GoogleAuthentication = ({ t }: { t: (key: string) => string }) => {
    const [step, setStep] = useState(1);
    const [isOpen, setIsOpen] = useState(false);
    const [get2faGoogleStatus, set2faGoogleStatus] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();

    const next = async () => {
        setStep(step + 1);
        if (step + 1 == 2) {
            const data = {
                email: adminData?.email,
            };
            await generate2FAQ(data);
        }
    };

    useEffect(() => {
        step == 4 ? setIsOpen(true) : setIsOpen(false);
    }, [step]);

    const [google2faData, setGoogle2faData] = useState<Google2faDataprops>({ secret: "", data_url: "" });

    const {
        data: profileData,
        isFetching: profileLoading,
        refetch,
    } = useQuery(
        useMemo(() => ["adminProfile"], []),
        async () => {
            const response = await getProfile({ isPermission: true });
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: generate2FAQ } = useMutation(
        async (data: any) => {
            const response = await generateGoogle2faLogin(data);
            setGoogle2faData(response?.data);
            return response;
        },
        {
            onSuccess: (res) => {
                const errorStatus = res?.status;
                if (errorStatus == 2) {
                    handleApiError(res?.error);
                }
            },
            onError: (error: any) => { },
        }
    );

    useEffect(() => {
        set2faGoogleStatus(profileData?.google2faStatus);
    }, [profileData]);

    const handleChangeGoogleAuth = () => {
        if (get2faGoogleStatus === 1) {
            setIsOpen(true);
            setStep(1);
        } else {
            set2faGoogleStatus(1);
        }
    };

    return (
        <Card>
            {profileLoading ? (
                <Loading2 />
            ) : (
                <>
                    <CardHeader className="border-b py-2 xl:py-4 flex items-center justify-between flex-row">
                        <H5>{t("authenticator.title")}</H5>
                        <div className="flex items-center gap-2">
                            <Label htmlFor="airplane-mode">{t("authenticator.subtitle")}</Label>
                            <Switch
                                id="airplane-mode"
                                checked={get2faGoogleStatus === 1 ? true : false}
                                disabled={get2faGoogleStatus === 1 ? false : true}
                                onClick={handleChangeGoogleAuth}
                            />
                        </div>
                    </CardHeader>

                    {profileData?.google2faStatus == 2 ? (
                        <div className="">
                            <div className="py-2 xl:py-4">
                                <ul className="flex items-start max-w-[90%] mx-auto w-full">
                                    <li className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1`}>
                                        <div
                                            className={`bg-primary text-white sm:h-9 h-7 sm:w-9 w-7 border border-secondary rounded-full flex items-center justify-center z-[1]`}
                                        >
                                            1
                                        </div>
                                        <H6
                                            className="text-primary/90 max-w-[50px] sm:max-w-[unset] truncate"
                                            title="Download App"
                                        >
                                            {t("authenticator.download_app")}
                                        </H6>
                                    </li>

                                    <li
                                        className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 1 ? "before:bg-primary" : "before:bg-primary/20"
                                            } sm:before:top-[18px] before:top-3 before:end-1/2`}
                                    >
                                        <div
                                            className={`${step > 1
                                                    ? "bg-primary text-white border border-secondary"
                                                    : "bg-muted-foreground border border-primary text-white/50"
                                                } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                                        >
                                            2
                                        </div>
                                        <H6
                                            className={`${step > 1 ? "text-primary/90" : "text-secondary/50"
                                                } max-w-[50px] sm:max-w-[unset] truncate`}
                                            title="Scan QR Code"
                                        >
                                            {t("authenticator.scan_qr")}
                                        </H6>
                                    </li>

                                    <li
                                        className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 2 ? "before:bg-primary" : "before:bg-primary/20"
                                            } sm:before:top-[18px] before:top-3 before:end-1/2`}
                                    >
                                        <div
                                            className={`${step > 2
                                                    ? "bg-primary text-white border border-secondary"
                                                    : "bg-muted-foreground border border-primary text-white/50"
                                                } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                                        >
                                            3
                                        </div>
                                        <H6
                                            className={`${step > 2 ? "text-primary/90" : "text-secondary/50"
                                                } max-w-[50px] sm:max-w-[unset] truncate`}
                                            title="Backup Key"
                                        >
                                            {t("authenticator.backup_key")}
                                        </H6>
                                    </li>

                                    <li
                                        className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 3 ? "before:bg-primary" : "before:bg-primary/20"
                                            } sm:before:top-[18px] before:top-3 before:end-1/2`}
                                    >
                                        <div
                                            className={`${step > 3
                                                    ? "bg-primary text-white border border-secondary"
                                                    : "bg-muted-foreground border border-primary text-white/50"
                                                } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                                        >
                                            4
                                        </div>
                                        <H6
                                            className={`${step > 3 ? "text-primary/90" : "text-secondary/50"
                                                } max-w-[50px] sm:max-w-[120px] md:max-w-[unset] truncate`}
                                            title="Enabled Google Authenticator"
                                        >
                                            {t("authenticator.title")}
                                        </H6>
                                    </li>
                                </ul>

                                <div className="min-h-[410px] flex items-center justify-center">
                                    {step == 1 ? (
                                        <StepFirst t={t} />
                                    ) : step == 2 ? (
                                        <StepSecond t={t} google2faData={google2faData} />
                                    ) : (
                                        <StepThird t={t} google2faData={google2faData} />
                                    )}
                                </div>
                            </div>

                            <CardFooter className="justify-end gap-4 xl:gap-6 py-2 xl:py-4 border-t">
                                {step > 1 && (
                                    <Button
                                        variant="lightSecondary"
                                        className="w-full sm:max-w-40"
                                        onClick={() => setStep(step - 1)}
                                    >
                                        {t("authenticator.previous")}
                                    </Button>
                                )}
                                {step < 4 && (
                                    <Button variant={"lightPrimary"} className="w-full sm:max-w-40" onClick={() => next()}>
                                        {t("authenticator.next")}
                                    </Button>
                                )}
                            </CardFooter>
                        </div>
                    ) : (
                        <div className="py-12 px-4">
                            <p className="md:text-xl font-400 text-muted text-center">{t("authenticator.disable_notice")}</p>
                        </div>
                    )}
                </>
            )}

            <GoogleAuthenticatorModal
                t={t}
                isOpen={isOpen}
                close={() => setIsOpen(false)}
                setIsOpen={setIsOpen}
                adminData={adminData}
                messageStatus={get2faGoogleStatus}
            />
        </Card>
    );
};

export default GoogleAuthentication;
