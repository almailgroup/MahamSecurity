"use client";

import { useRouter, useParams, usePathname } from "next/navigation";

export function useAppNavigation() {
    const router = useRouter();
    const params = useParams() as { lng: string };
    const pathname = usePathname();
    const { lng } = params;
    const matchResult = pathname && pathname.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
    const hasLanguageAndUser = matchResult !== null;
    const pathUser = hasLanguageAndUser ? matchResult[2] : null;

    /**
     * Navigate to a specific route while maintaining language prefix
    */
    const navigateTo = (path: string) => {
        const cleanPath = path.startsWith("/") ? path.slice(1) : path;
        console.log(`Navigating to: /${lng}/${pathUser}/${cleanPath}`, pathUser);

        router.push(`/${lng}/${pathUser}/${cleanPath}`);
    };

    return { navigateTo };
}
