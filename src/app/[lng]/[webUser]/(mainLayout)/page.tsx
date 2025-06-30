"use client"
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react"

type Props = {}

export default function Page({ }: Props) {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const useStore = useAuthStore();
    const { isAuthenticated } = useStore();
    const route = useRouter()
    useEffect(() => {
        if (isAuthenticated) {
            route.push(`/${lng}/${webUser}/dashboard`);
        } else {
            route.push(`/${lng}/${webUser}/auth/login`);
        }
    }, [isAuthenticated])

    return (
        <></>
    )
}