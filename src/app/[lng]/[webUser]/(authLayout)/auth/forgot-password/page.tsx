"use client";
import { forgetPawdCookieKeyName } from "@/actions/clientCommon";
import ForgotPassword from "@/components/pages/auth/forgot-password";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import Cookies from "js-cookie";

export default function ForgotPasswordPage() {
    const params = useParams() as { lng: string; webUser: string };
    const { webUser } = params;
    const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
    const forgotData = Cookies.get(forgetPwdCookieName);

    useEffect(() => {
        if (forgotData) {
            Cookies.remove(forgetPwdCookieName);
        }
    }, [forgotData]);

    return (
        <>
            <ForgotPassword />
        </>
    );
}
