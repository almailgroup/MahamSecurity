"use client";

import { useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

/** Legacy /support-ticket/site → site-management */
export default function SiteSupportpage() {
    const params = useParams() as { lng: string; webUser: string };
    const router = useRouter();
    const searchParams = useSearchParams();

    useEffect(() => {
        const qs = searchParams?.toString();
        const path = `/${params.lng}/${params.webUser}/support-ticket/site-management${
            qs ? `?${qs}` : ""
        }`;
        router.replace(path);
    }, [params.lng, params.webUser, router, searchParams]);

    return null;
}
