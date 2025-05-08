import LoginForm from "@/components/pages/auth/login-form";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login | Admin",
};

interface LoginPageProps {
  params: {
    lng: string;
  };
}

export default function LoginPage({ params }: LoginPageProps) {
  const { lng } = params;
  
  return (
    <>
      <LoginForm lng={lng} />
    </>
  );
}