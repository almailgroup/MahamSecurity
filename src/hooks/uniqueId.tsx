import { useEffect, useState } from "react";

function generateUniqueId(prefix = ""): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 9);
    return `${prefix}${timestamp}${random}`;
}
export function useUniqueId(prefix = ""): string {
    const [uniqueId, setUniqueId] = useState<string>("");

    useEffect(() => {
        const id = generateUniqueId(prefix);
        setUniqueId(id);
    }, [prefix]);

    return uniqueId;
}