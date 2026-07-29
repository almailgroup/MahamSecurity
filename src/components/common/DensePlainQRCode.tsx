"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

type DensePlainQRCodeProps = {
    value: string;
    size?: number;
    className?: string;
};

/**
 * Renders a denser QR (forced version, like longer site keys) while keeping
 * the scanned payload exactly equal to `value` (e.g. VS-260727-5288BD).
 */
const DensePlainQRCode = ({ value, size = 180, className }: DensePlainQRCodeProps) => {
    const [svg, setSvg] = useState<string>("");

    useEffect(() => {
        let cancelled = false;
        if (!value) {
            setSvg("");
            return;
        }

        QRCode.toString(value, {
            type: "svg",
            width: size,
            margin: 1,
            // Match site-key density (~version 6) without changing scanned text
            version: 6,
            errorCorrectionLevel: "H",
            color: {
                dark: "#000000",
                light: "#FFFFFF",
            },
        })
            .then((next) => {
                if (!cancelled) setSvg(next);
            })
            .catch((err) => {
                console.error("Failed to render dense QR:", err);
                if (!cancelled) setSvg("");
            });

        return () => {
            cancelled = true;
        };
    }, [value, size]);

    if (!svg) {
        return (
            <div
                className={className}
                style={{ width: size, height: size, background: "#fff" }}
                aria-hidden
            />
        );
    }

    return (
        <div
            className={className}
            style={{ width: size, height: size, lineHeight: 0 }}
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
};

export default DensePlainQRCode;
