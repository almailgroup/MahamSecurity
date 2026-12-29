import type { Metadata } from "next";

import { LegalPage, legalTitle } from "@/components/public/legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await legalTitle("licence") };
}

/** Public, no sign-in: `/{en,ar,hi,ur}/end-user-license` (CMS type 3). */
export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LegalPage slug="licence" searchParams={searchParams} />;
}
