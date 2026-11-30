"use client";

import { useEffect } from "react";
import { initSwalForRadixDialogs } from "@/lib/swal";

/** Ensures SweetAlert2 works when opened over Radix Dialog modals. */
export default function SwalInit() {
    useEffect(() => {
        initSwalForRadixDialogs();
    }, []);

    return null;
}
