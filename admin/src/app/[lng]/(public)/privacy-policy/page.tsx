import type { Metadata } from "next";

import { LegalPage, legalTitle } from "@/components/public/legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await legalTitle("privacy") };
}

/** Public, no sign-in: `/{en,ar,hi,ur}/privacy-policy` (CMS type 1). */
export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LegalPage slug="privacy" searchParams={searchParams} />;
}
