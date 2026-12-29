import type { Metadata } from "next";

import { LegalPage, legalTitle } from "@/components/public/legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await legalTitle("terms") };
}

/** Public, no sign-in: `/{en,ar,hi,ur}/terms-conditions` (CMS type 2). */
export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LegalPage slug="terms" searchParams={searchParams} />;
}
