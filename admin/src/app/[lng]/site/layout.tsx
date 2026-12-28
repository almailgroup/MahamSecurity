import type { ReactNode } from "react";

import { PanelLayout } from "@/components/panel/panel-layout";

/** Every page of the Site panel (`/[lng]/site/...`). */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <PanelLayout panel="site">{children}</PanelLayout>;
}
