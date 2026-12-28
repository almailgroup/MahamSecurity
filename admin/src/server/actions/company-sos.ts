"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { SOS_MESSAGE_MAX, sosSendSchema } from "@/lib/company-comms/sos";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { commsSession } from "../comms-access";
import { fieldMessages, isRefused } from "../team-access";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const coordinate = (value: unknown, limit: number) => {
  const number = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

/**
 * POST /sos/send-alert from site management (inventory-company-ops §8): the place is where the
 * browser says the person is, else the site's saved location; the address and country are the
 * site's saved ones (no outside map service is asked). Without any location the alert stops.
 */
export async function sendSos(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await commsSession(null, "sosSend");
  if (isRefused(session)) return session;
  const values = record(input);
  const checked = sosSendSchema.safeParse({ message: text(values.message, SOS_MESSAGE_MAX + 100) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));

  const profile = await actionApi<unknown>("/user/get-profile", { lang }, session);
  const site = profile.ok && isRecord(profile.data) ? profile.data : {};
  const address = isRecord(site.address) ? site.address : {};
  const saved = isRecord(site.location) && Array.isArray(site.location.coordinates) ? site.location.coordinates : [];
  const savedLng = coordinate(saved[0], 180);
  const savedLat = coordinate(saved[1], 90);
  const browserLat = coordinate(values.latitude, 90);
  const browserLng = coordinate(values.longitude, 180);
  const fromBrowser = browserLat !== null && browserLng !== null;
  const latitude = fromBrowser ? browserLat : savedLat;
  const longitude = fromBrowser ? browserLng : savedLng;
  if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) return failWith(t("companyComms.sos.send.noPlace"));

  const savedAddress = (typeof address.fullAddress === "string" ? address.fullAddress : "").trim();
  const place = (savedAddress || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`).slice(0, 255);
  const country = (typeof address.country === "string" && address.country.trim().length >= 2 ? address.country.trim() : "Unknown").slice(0, 50);
  const body = {
    address: place,
    country,
    coordinates: [longitude, latitude],
    ...(checked.data.message ? { message: checked.data.message } : {}),
  };
  const result = await actionApi("/sos/send-alert", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t(fromBrowser ? "companyComms.sos.send.sent" : "companyComms.sos.send.sentSaved"));
}
