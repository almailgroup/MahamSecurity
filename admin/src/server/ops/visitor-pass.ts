import "server-only";

import { headers } from "next/headers";

import { qrPicture, type QrPicture } from "@/lib/people/qr";

import { currentAddress } from "../panel-address";

/**
 * The visitor pass link the mobile apps put in the QR (`<site>/en/visitor-pass/<code>`), on the
 * public address. The old web QR held only the bare code (inventory §2.8).
 */
export async function visitorPassQr(code: string): Promise<{ link: string; picture: QrPicture | null }> {
  const here = await currentAddress();
  let origin = here.origins?.welcome ?? "";
  if (!origin) {
    const list = await headers();
    const host = list.get("x-forwarded-host") ?? list.get("host") ?? "";
    const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
    origin = host ? `${proto}://${host}` : "";
  }
  const link = `${origin.replace(/\/+$/, "")}/en/visitor-pass/${encodeURIComponent(code)}`;
  return { link, picture: qrPicture(link) };
}
