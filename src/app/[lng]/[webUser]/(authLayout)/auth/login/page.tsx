"use client";
import LoginForm from "@/components/pages/auth/login-form";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useEffect } from "react";

export default function LoginPage() {
  const useStore = useAuthStore();
  const { removeAdminData } = useStore()
  useEffect(() => {
    removeAdminData();
  }, [])

  return (
    <><LoginForm /></>
  )
}
