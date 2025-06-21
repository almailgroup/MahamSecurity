"use client";

import { storageKeyName, WebUserType } from "@/actions/clientCommon";
import { createAuthStore } from "@/context/createAuthStore";
import { useParams } from "next/navigation";
import { useMemo } from "react";
const storeCache = new Map<string, ReturnType<typeof createAuthStore>>();

export const useAuthStore = () => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;

    const storageKey = useMemo(() => {
        const storageName = storageKeyName(webUser);
        return storageName;
    }, [webUser]);

    //const useStore = useMemo(() => createAuthStore(storageKey), [storageKey]);

    const useStore = useMemo(() => {
        if (!storeCache.has(storageKey)) {
            storeCache.set(storageKey, createAuthStore(storageKey));
        }
        return storeCache.get(storageKey)!;
    }, [storageKey]);

    return useStore;
};
