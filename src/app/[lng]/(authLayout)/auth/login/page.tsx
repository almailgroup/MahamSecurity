"use client";
import LoginForm from "@/components/pages/auth/login-form";
import { authStore } from "@/context/AuthProvider";
import { useEffect } from "react";

export default function LoginPage() {
  const { removeAdminData } = authStore()
  useEffect(() => {
    removeAdminData();
  }, [])

  return (
    <><LoginForm /></>
  )
}
