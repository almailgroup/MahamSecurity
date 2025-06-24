"use client";
import { forgetPawdCookieKeyName } from "@/actions/clientCommon";
import LoginForm from "@/components/pages/auth/login-form";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import Cookies from "js-cookie";

export default function LoginPage() {
  const useStore = useAuthStore();
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
  const { removeAdminData } = useStore();
  useEffect(() => {
    Cookies.remove(forgetPwdCookieName);
    removeAdminData();
  }, []);

  return (
    <>
      <LoginForm />
    </>
  );
}
